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

/** Lớp nền (vũ trụ, sao, hiệu ứng shop) nằm trên lớp GPU riêng: không dừng khi cuộn. */
const BACKGROUND = '.sky-fx, .star-parallax, .fx-plasma, .fx-meteors, .fx-aurora, .fx-fireflies, .fx-scan, .fx-ripple';

function inBackground(target: EventTarget | Element | null | undefined): boolean {
  return target instanceof Element && target.closest(BACKGROUND) != null;
}

/**
 * Tạm dừng animation CSS/SVG của giao diện trong lúc cuộn để cuộn mượt trên
 * máy yếu; chạy lại 200 ms sau khi ngừng cuộn.
 *
 * Bản 4.5.1: bỏ qua lớp nền. Trước đây dừng cả nền nên sao băng, tàu, Mặt Trăng
 * đứng lại mỗi lần lướt/đổi tab, và lệch với các hẹn giờ chạy theo giờ thật
 * (tàu biến mất giữa chừng, mảnh vỡ bắn trượt Mặt Trăng).
 */
function pauseAnimationsWhileScrolling() {
  let timer = 0;
  let paused: Animation[] | null = null;
  let pausedSvg: SVGSVGElement[] = [];
  const onScroll = () => {
    if (!paused) {
      paused = document
        .getAnimations()
        .filter((a) => a.playState === 'running' && !inBackground((a.effect as KeyframeEffect | null)?.target));
      for (const a of paused) a.pause();
      pausedSvg = [...document.querySelectorAll('svg')].filter((svg) => !inBackground(svg));
      pausedSvg.forEach((svg) => svg.pauseAnimations());
    }
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      for (const a of paused ?? []) a.play();
      paused = null;
      pausedSvg.forEach((svg) => svg.unpauseAnimations());
      pausedSvg = [];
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
