import { memo, useEffect, useRef } from 'react';

/** Biên độ dịch tối đa của lớp sao (px). */
const RANGE = 16;
/** Bỏ qua dao động nhỏ hơn ngưỡng này để không vẽ lại liên tục. */
const DEADZONE = 0.04;

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Lớp sao trôi nhẹ theo độ nghiêng điện thoại (deviceorientation),
 * hoặc theo chuột trên máy tính. Tắt khi người dùng chọn giảm chuyển động.
 */
function StarParallax() {
  const layer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reducedMotion()) return;
    let tx = 0;
    let ty = 0;
    let x = 0;
    let y = 0;
    let raf = 0;
    let baseBeta: number | null = null;

    const tick = () => {
      x += (tx - x) * 0.1;
      y += (ty - y) * 0.1;
      if (layer.current) {
        layer.current.style.transform = `translate3d(${(x * RANGE).toFixed(1)}px, ${(y * RANGE).toFixed(1)}px, 0)`;
      }
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.01 ? requestAnimationFrame(tick) : 0;
    };

    const aim = (nx: number, ny: number) => {
      if (Math.abs(nx - tx) < DEADZONE && Math.abs(ny - ty) < DEADZONE) return;
      tx = nx;
      ty = ny;
      raf ||= requestAnimationFrame(tick);
    };

    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      // Lấy tư thế cầm máy lúc đầu làm gốc để không bị lệch sẵn.
      baseBeta ??= e.beta;
      aim(Math.max(-1, Math.min(1, e.gamma / 30)), Math.max(-1, Math.min(1, (e.beta - baseBeta) / 30)));
    };

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      aim((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    };

    window.addEventListener('deviceorientation', onTilt);
    window.addEventListener('pointermove', onPointer, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('deviceorientation', onTilt);
      window.removeEventListener('pointermove', onPointer);
    };
  }, []);

  return (
    <div className="star-parallax" aria-hidden="true">
      <div className="star-layer" ref={layer} />
    </div>
  );
}

export default memo(StarParallax);
