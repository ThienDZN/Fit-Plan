package com.thien.fitplan;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.provider.OpenableColumns;
import android.webkit.MimeTypeMap;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Cầu nối JS ↔ trình phát nhạc gốc. Tên phía JS: "FitMusic".
 * File nhạc người dùng chọn được chép vào filesDir/music để phát được cả
 * khi quyền đọc file gốc hết hạn.
 */
@CapacitorPlugin(name = "FitMusic")
public class MusicPlugin extends Plugin {

    private final Handler main = new Handler(Looper.getMainLooper());

    @Override
    public void load() {
        MusicService.listener = (active, playing, title, index, count) -> {
            JSObject s = new JSObject();
            s.put("active", active);
            s.put("playing", playing);
            s.put("title", title);
            s.put("index", index);
            s.put("count", count);
            notifyListeners("state", s, true);
        };
    }

    @Override
    protected void handleOnDestroy() {
        MusicService.listener = null;
    }

    private File musicDir() {
        File dir = new File(getContext().getFilesDir(), "music");
        if (!dir.exists()) dir.mkdirs();
        return dir;
    }

    @PluginMethod
    public void pick(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("audio/*");
        intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        startActivityForResult(call, intent, "onPicked");
    }

    @ActivityCallback
    private void onPicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSArray out = new JSArray();
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            JSObject r = new JSObject();
            r.put("tracks", out);
            call.resolve(r);
            return;
        }
        Intent data = result.getData();
        List<Uri> uris = new ArrayList<>();
        if (data.getClipData() != null) {
            for (int i = 0; i < data.getClipData().getItemCount(); i++) uris.add(data.getClipData().getItemAt(i).getUri());
        } else if (data.getData() != null) {
            uris.add(data.getData());
        }
        // Chép file có thể lâu (nhạc vài MB) nên làm ở luồng nền.
        new Thread(() -> {
            ContentResolver cr = getContext().getContentResolver();
            for (Uri uri : uris) {
                try {
                    String name = displayName(cr, uri);
                    String ext = MimeTypeMap.getSingleton().getExtensionFromMimeType(cr.getType(uri));
                    String id = "m-" + UUID.randomUUID().toString().substring(0, 12);
                    File dest = new File(musicDir(), id + (ext != null ? "." + ext : ""));
                    try (InputStream in = cr.openInputStream(uri); OutputStream os = new FileOutputStream(dest)) {
                        if (in == null) continue;
                        byte[] buf = new byte[64 * 1024];
                        int n;
                        while ((n = in.read(buf)) > 0) os.write(buf, 0, n);
                    }
                    JSObject t = new JSObject();
                    t.put("id", id);
                    t.put("name", name != null ? name : id);
                    t.put("path", dest.getAbsolutePath());
                    out.put(t);
                } catch (Exception ignored) {
                    // Bỏ qua file không đọc được, thêm các file còn lại.
                }
            }
            JSObject r = new JSObject();
            r.put("tracks", out);
            call.resolve(r);
        }).start();
    }

    private String displayName(ContentResolver cr, Uri uri) {
        try (Cursor c = cr.query(uri, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (c != null && c.moveToFirst()) return c.getString(0);
        } catch (Exception ignored) {
            // không lấy được tên
        }
        return uri.getLastPathSegment();
    }

    @PluginMethod
    public void remove(PluginCall call) {
        String path = call.getString("path");
        if (path != null) {
            File f = new File(path);
            // Chỉ xoá file nằm trong thư mục nhạc của app.
            if (f.getParentFile() != null && f.getParentFile().equals(musicDir())) f.delete();
        }
        call.resolve();
    }

    @PluginMethod
    public void play(PluginCall call) {
        JSArray arr = call.getArray("tracks");
        List<MusicService.Track> list = new ArrayList<>();
        try {
            JSONArray a = arr != null ? arr : new JSONArray();
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.getJSONObject(i);
                String path = o.optString("path", "");
                if (!path.isEmpty() && new File(path).exists()) list.add(new MusicService.Track(path, o.optString("title", "")));
            }
        } catch (Exception e) {
            call.reject("Danh sách nhạc không hợp lệ");
            return;
        }
        if (list.isEmpty()) {
            call.reject("Không có bài nào phát được");
            return;
        }
        main.post(() -> {
            MusicService.setPlaylist(list);
            MusicService.send(getContext(), MusicService.ACTION_PLAY);
        });
        call.resolve();
    }

    private void control(PluginCall call, String action) {
        main.post(() -> {
            if (MusicService.active) MusicService.send(getContext(), action);
        });
        call.resolve();
    }

    @PluginMethod
    public void pause(PluginCall call) {
        control(call, MusicService.ACTION_PAUSE);
    }

    @PluginMethod
    public void resume(PluginCall call) {
        control(call, MusicService.ACTION_RESUME);
    }

    @PluginMethod
    public void next(PluginCall call) {
        control(call, MusicService.ACTION_NEXT);
    }

    @PluginMethod
    public void prev(PluginCall call) {
        control(call, MusicService.ACTION_PREV);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        control(call, MusicService.ACTION_STOP);
    }

    @PluginMethod
    public void getState(PluginCall call) {
        main.post(() -> {
            JSObject s = new JSObject();
            s.put("active", MusicService.active);
            s.put("playing", MusicService.playing);
            s.put("title", MusicService.currentTitle());
            s.put("index", MusicService.index);
            s.put("count", MusicService.playlist.size());
            call.resolve(s);
        });
    }
}
