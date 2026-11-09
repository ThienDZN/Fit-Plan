import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/exo-2/400.css';
import '@fontsource/exo-2/600.css';
import '@fontsource/exo-2/700.css';
import '@fontsource/exo-2/800.css';
import '@fontsource/exo-2/vietnamese-400.css';
import '@fontsource/exo-2/vietnamese-600.css';
import '@fontsource/exo-2/vietnamese-700.css';
import '@fontsource/exo-2/vietnamese-800.css';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import '@fontsource/be-vietnam-pro/vietnamese-400.css';
import '@fontsource/be-vietnam-pro/vietnamese-600.css';
import '@fontsource/be-vietnam-pro/vietnamese-700.css';
import './theme.css';
import './styles.css';
import App from './App.tsx';
import { installBackHandler } from './hooks/useBackHandler';

/**
 * Tạm dừng mọi animation CSS/SVG đang chạy trong lúc cuộn để cuộn mượt
 * trên máy yếu; chạy lại 200 ms sau khi ngừng cuộn.
 */
function pauseAnimationsWhileScrolling() {
  let timer = 0;
  let paused: Animation[] | null = null;
  const setSvg = (pause: boolean) => {
    document.querySelectorAll('svg').forEach((svg) => {
      if (pause) svg.pauseAnimations();
      else svg.unpauseAnimations();
    });
  };
  const onScroll = () => {
    if (!paused) {
      paused = document.getAnimations().filter((a) => a.playState === 'running');
      for (const a of paused) a.pause();
      setSvg(true);
    }
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      for (const a of paused ?? []) a.play();
      paused = null;
      setSvg(false);
    }, 200);
  };
  window.addEventListener('scroll', onScroll, { passive: true, capture: true });
  window.addEventListener('touchmove', onScroll, { passive: true });
}

installBackHandler();
pauseAnimationsWhileScrolling();


createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Đăng ký service worker để cài được lên màn hình chính và chạy offline.
// Chỉ chạy ở bản build (không đăng ký khi dev để tránh cache đè code mới).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      // Không đăng ký được thì app vẫn chạy bình thường, chỉ mất chế độ offline.
    });
  });
}
