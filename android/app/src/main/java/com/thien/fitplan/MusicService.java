package com.thien.fitplan;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Phát nhạc tập trong foreground service: vẫn phát khi tắt màn hình hoặc
 * thoát khỏi app, điều khiển bằng nút trên thanh thông báo.
 * Hết danh sách thì xáo trộn lại và phát tiếp.
 */
public class MusicService extends Service {

    public static final String ACTION_PLAY = "com.thien.fitplan.music.PLAY";
    public static final String ACTION_PAUSE = "com.thien.fitplan.music.PAUSE";
    public static final String ACTION_RESUME = "com.thien.fitplan.music.RESUME";
    public static final String ACTION_NEXT = "com.thien.fitplan.music.NEXT";
    public static final String ACTION_PREV = "com.thien.fitplan.music.PREV";
    public static final String ACTION_STOP = "com.thien.fitplan.music.STOP";

    private static final String CHANNEL = "fitplan_music";
    private static final int NOTIFY_ID = 7301;

    public static class Track {
        final String path;
        final String title;

        Track(String path, String title) {
            this.path = path;
            this.title = title;
        }
    }

    /** Báo trạng thái về plugin (để gửi sang JS). */
    public interface Listener {
        void onState(boolean active, boolean playing, String title, int index, int count);
    }

    // Trạng thái dùng chung giữa service và plugin (một trình phát cho cả app).
    static final List<Track> playlist = new ArrayList<>();
    static int index = 0;
    static boolean playing = false;
    static boolean active = false;
    static Listener listener;

    private MediaPlayer player;
    private AudioManager audioManager;
    private AudioFocusRequest focusRequest;
    private boolean pausedByFocus = false;
    private int failStreak = 0;

    static void setPlaylist(List<Track> tracks) {
        playlist.clear();
        playlist.addAll(tracks);
        index = 0;
    }

    static String currentTitle() {
        return active && index < playlist.size() ? playlist.get(index).title : "";
    }

    static void send(Context ctx, String action) {
        Intent i = new Intent(ctx, MusicService.class).setAction(action);
        if (ACTION_PLAY.equals(action) && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            ctx.startForegroundService(i);
        } else {
            ctx.startService(i);
        }
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Nhạc tập", NotificationManager.IMPORTANCE_LOW);
            ch.setShowBadge(false);
            getSystemService(NotificationManager.class).createNotificationChannel(ch);
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : null;
        // Phải lên foreground ngay khi được gọi bằng startForegroundService.
        goForeground();
        if (action == null || playlist.isEmpty()) {
            if (playlist.isEmpty()) stopAll();
            return START_NOT_STICKY;
        }
        switch (action) {
            case ACTION_PLAY:
                failStreak = 0;
                active = true;
                playAt(0);
                break;
            case ACTION_PAUSE:
                pause();
                break;
            case ACTION_RESUME:
                resume();
                break;
            case ACTION_NEXT:
                failStreak = 0;
                advance(1);
                break;
            case ACTION_PREV:
                failStreak = 0;
                advance(-1);
                break;
            case ACTION_STOP:
                stopAll();
                break;
            default:
                break;
        }
        return START_NOT_STICKY;
    }

    private void advance(int delta) {
        int next = index + delta;
        if (next >= playlist.size()) {
            Collections.shuffle(playlist);
            next = 0;
        } else if (next < 0) {
            next = playlist.size() - 1;
        }
        playAt(next);
    }

    private void playAt(int i) {
        if (playlist.isEmpty()) {
            stopAll();
            return;
        }
        index = Math.max(0, Math.min(playlist.size() - 1, i));
        releasePlayer();
        if (!requestFocus()) {
            playing = false;
            update();
            return;
        }
        MediaPlayer mp = new MediaPlayer();
        player = mp;
        mp.setWakeMode(getApplicationContext(), PowerManager.PARTIAL_WAKE_LOCK);
        mp.setAudioAttributes(
            new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                .build()
        );
        mp.setOnPreparedListener((p) -> {
            failStreak = 0;
            p.start();
            playing = true;
            update();
        });
        mp.setOnCompletionListener((p) -> advance(1));
        mp.setOnErrorListener((p, what, extra) -> {
            skipBroken();
            return true;
        });
        try {
            mp.setDataSource(playlist.get(index).path);
            mp.prepareAsync();
        } catch (Exception e) {
            skipBroken();
            return;
        }
        playing = true;
        update();
    }

    /** File hỏng: sang bài sau; bài nào cũng hỏng thì dừng hẳn. */
    private void skipBroken() {
        if (++failStreak >= playlist.size()) {
            stopAll();
        } else {
            advance(1);
        }
    }

    private void pause() {
        if (player != null && player.isPlaying()) player.pause();
        playing = false;
        update();
    }

    private void resume() {
        if (player == null) {
            playAt(index);
            return;
        }
        if (!requestFocus()) return;
        player.start();
        playing = true;
        pausedByFocus = false;
        update();
    }

    private void stopAll() {
        releasePlayer();
        abandonFocus();
        playing = false;
        active = false;
        notifyListener();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(STOP_FOREGROUND_REMOVE);
        } else {
            stopForeground(true);
        }
        stopSelf();
    }

    private void releasePlayer() {
        if (player != null) {
            try {
                player.release();
            } catch (Exception ignored) {
                // đã giải phóng
            }
            player = null;
        }
    }

    // ---- Audio focus: có cuộc gọi / app khác phát thì tạm dừng ----

    private final AudioManager.OnAudioFocusChangeListener focusListener = (change) -> {
        if (change == AudioManager.AUDIOFOCUS_LOSS) {
            pause();
        } else if (change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) {
            if (playing) {
                pausedByFocus = true;
                pause();
            }
        } else if (change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK) {
            if (player != null) player.setVolume(0.3f, 0.3f);
        } else if (change == AudioManager.AUDIOFOCUS_GAIN) {
            if (player != null) player.setVolume(1f, 1f);
            if (pausedByFocus) resume();
        }
    };

    private boolean requestFocus() {
        int res;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            if (focusRequest == null) {
                focusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                    .setAudioAttributes(
                        new AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_MEDIA)
                            .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                            .build()
                    )
                    .setOnAudioFocusChangeListener(focusListener)
                    .build();
            }
            res = audioManager.requestAudioFocus(focusRequest);
        } else {
            res = audioManager.requestAudioFocus(focusListener, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN);
        }
        return res == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
    }

    private void abandonFocus() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            if (focusRequest != null) audioManager.abandonAudioFocusRequest(focusRequest);
        } else {
            audioManager.abandonAudioFocus(focusListener);
        }
    }

    // ---- Thông báo ----

    private PendingIntent action(String a, int code) {
        Intent i = new Intent(this, MusicService.class).setAction(a);
        return PendingIntent.getService(this, code, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private Notification buildNotification() {
        Intent open = new Intent(this, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent content = PendingIntent.getActivity(
            this,
            0,
            open,
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
        );
        String title = currentTitle();
        String sub = playlist.isEmpty() ? "" : (index + 1) + "/" + playlist.size() + " · Nhạc tập FitPlan";
        return new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(playing ? android.R.drawable.ic_media_play : android.R.drawable.ic_media_pause)
            .setContentTitle(title.isEmpty() ? "Nhạc tập" : title)
            .setContentText(sub)
            .setContentIntent(content)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setShowWhen(false)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setCategory(NotificationCompat.CATEGORY_TRANSPORT)
            .addAction(android.R.drawable.ic_media_previous, "Trước", action(ACTION_PREV, 1))
            .addAction(
                playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play,
                playing ? "Dừng" : "Phát",
                action(playing ? ACTION_PAUSE : ACTION_RESUME, 2)
            )
            .addAction(android.R.drawable.ic_media_next, "Sau", action(ACTION_NEXT, 3))
            .addAction(android.R.drawable.ic_menu_close_clear_cancel, "Tắt", action(ACTION_STOP, 4))
            .build();
    }

    private void goForeground() {
        Notification n = buildNotification();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIFY_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        } else {
            startForeground(NOTIFY_ID, n);
        }
    }

    private void update() {
        if (active) {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            nm.notify(NOTIFY_ID, buildNotification());
        }
        notifyListener();
    }

    private void notifyListener() {
        Listener l = listener;
        if (l != null) l.onState(active, playing, currentTitle(), index, playlist.size());
    }

    @Override
    public void onDestroy() {
        releasePlayer();
        abandonFocus();
        playing = false;
        active = false;
        notifyListener();
        super.onDestroy();
    }
}
