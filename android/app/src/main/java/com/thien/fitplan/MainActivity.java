package com.thien.fitplan;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Plugin trong app (không qua npm) phải đăng ký trước super.onCreate.
        registerPlugin(MusicPlugin.class);
        registerPlugin(SpeechPlugin.class);
        super.onCreate(savedInstanceState);
        // Nút Back: hỏi web trước (window.__fitplanBack đóng hộp thoại / màn
        // chi tiết đang mở). Web trả 'y' là đã xử lý; không thì thoát app.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView webView = getBridge() != null ? getBridge().getWebView() : null;
                if (webView == null) {
                    exitApp(this);
                    return;
                }
                webView.evaluateJavascript(
                    "(window.__fitplanBack && window.__fitplanBack()) ? 'y' : 'n'",
                    (value) -> {
                        if (!"\"y\"".equals(value)) exitApp(this);
                    }
                );
            }
        });
    }

    /** Tắt callback tạm thời để hệ thống xử lý Back mặc định (thoát app). */
    private void exitApp(OnBackPressedCallback callback) {
        callback.setEnabled(false);
        getOnBackPressedDispatcher().onBackPressed();
        callback.setEnabled(true);
    }
}
