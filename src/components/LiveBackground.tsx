import { useEffect, useRef } from 'react';

/**
 * Nền động: video hố đen teal (vòng lặp 8 giây, khổ dọc 736×1594) phủ kín màn hình.
 * Độ tối (để chữ trên card dễ đọc) đã nướng sẵn vào video và ảnh poster — không còn
 * lớp phủ toàn màn hình nào phải pha trộn lại ở mỗi khung hình.
 * Ảnh tĩnh cùng cảnh làm poster để hiện ngay khi mở app và khi người dùng chọn
 * giảm chuyển động. App chạy nền thì tạm dừng video cho đỡ tốn pin.
 */
const BASE = import.meta.env.BASE_URL;

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function LiveBackground() {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const sync = () => {
      // Cờ cho CSS: app ở nền thì tạm dừng mọi animation của lớp nền (cá voi, sứa, sao lấp lánh).
      document.documentElement.toggleAttribute('data-app-hidden', document.hidden);
      if (document.hidden) v.pause();
      else void v.play().catch(() => undefined);
    };
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, []);

  return (
    <>
      {reducedMotion() ? (
        <img className="live-bg" src={`${BASE}bg-live-poster.jpg`} alt="" aria-hidden="true" />
      ) : (
        <video
          ref={ref}
          className="live-bg"
          src={`${BASE}bg-live.mp4`}
          poster={`${BASE}bg-live-poster.jpg`}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          disablePictureInPicture
          aria-hidden="true"
        />
      )}
    </>
  );
}
