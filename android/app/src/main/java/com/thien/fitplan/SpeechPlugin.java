package com.thien.fitplan;

import android.speech.tts.TextToSpeech;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Phát âm từ vựng tiếng Anh bằng TextToSpeech có sẵn của Android (bản 4.5).
 * WebView không chắc có Web Speech API nên dùng engine gốc của máy.
 */
@CapacitorPlugin(name = "FitSpeech")
public class SpeechPlugin extends Plugin {

    private TextToSpeech tts;
    private boolean ready = false;
    private boolean failed = false;
    /** Câu chờ đọc khi engine chưa khởi động xong. */
    private final List<PluginCall> waiting = new ArrayList<>();

    @Override
    public void load() {
        tts = new TextToSpeech(getContext(), status -> {
            if (status == TextToSpeech.SUCCESS) {
                int r = tts.setLanguage(Locale.US);
                ready = r != TextToSpeech.LANG_MISSING_DATA && r != TextToSpeech.LANG_NOT_SUPPORTED;
                failed = !ready;
            } else {
                failed = true;
            }
            List<PluginCall> list = new ArrayList<>(waiting);
            waiting.clear();
            for (PluginCall c : list) run(c);
        });
    }

    @PluginMethod
    public void speak(PluginCall call) {
        if (!ready && !failed) {
            waiting.add(call);
            return;
        }
        run(call);
    }

    private void run(PluginCall call) {
        String text = call.getString("text", "");
        if (!ready || tts == null) {
            call.reject("TTS_UNAVAILABLE");
            return;
        }
        float rate = call.getFloat("rate", 0.9f);
        tts.setSpeechRate(rate);
        tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "fitplan-" + System.currentTimeMillis());
        JSObject ret = new JSObject();
        ret.put("ok", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void isAvailable(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("available", ready || !failed);
        call.resolve(ret);
    }

    @Override
    protected void handleOnDestroy() {
        if (tts != null) {
            tts.stop();
            tts.shutdown();
        }
    }
}
