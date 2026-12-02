import { useEffect, useRef, useState, type CSSProperties } from 'react';

/**
 * Lớp "đại dương vũ trụ" phía sau giao diện:
 *  - Tia sáng xuyên nước chiếu chéo từ trên xuống, rất mờ, sáng/tối chậm.
 *  - Sứa công nghệ (file SVG của người dùng, public/sua-cong-nghe.svg): chuông lưới lục
 *    giác có mạch điện và tia quét, lõi phát sáng, 8 xúc tu phát xung. Trôi chậm từ dưới
 *    lên và đung đưa; tối đa 2 con cùng lúc. Nhúng bằng <img> để id/keyframes trong file
 *    không đụng CSS của app. Tắt khi giảm chuyển động.
 */

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Sứa: mỗi lần chỉ một con; con mới xuất hiện khi con cũ đã trôi hết. */
const JELLY_GAP: [number, number] = [30000, 55000];
const JELLY_MAX = 1;

interface Jelly {
  id: number;
  style: CSSProperties;
  sway: CSSProperties;
}

/** Tỉ lệ khung hình của file sứa (viewBox 120×200). */
const JELLY_ASPECT = 120 / 200;

export default function OceanFx() {
  const [jellies, setJellies] = useState<Jelly[]>([]);
  const idRef = useRef(0);
  /** Số sứa đang trôi (để mỗi lần chỉ một con). */
  const aliveRef = useRef(0);

  useEffect(() => {
    if (reducedMotion()) return;
    const timers: number[] = [];
    let alive = true;
    const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));

    // head: bắt đầu giữa chừng (độ trễ âm) để mở app đã thấy sứa trên màn hình.
    const spawn = (head = 0) => {
      const id = ++idRef.current;
      aliveRef.current += 1;
      const dur = rnd(42, 64);
      const size = rnd(58, 96);
      const delay = -head * dur;
      setJellies((j) => [
        ...j,
        {
          id,
          style: {
            left: `${rnd(4, 82)}%`,
            width: `${size}px`,
            height: `${(size / JELLY_ASPECT).toFixed(1)}px`,
            // Con nhỏ ở xa: mờ hơn để có chiều sâu.
            opacity: (0.5 + (size - 58) / 110).toFixed(2),
            animationDuration: `${dur}s`,
            animationDelay: `${delay}s`,
            ['--drift' as string]: `${rnd(-40, 40)}px`,
          },
          sway: { animationDuration: `${rnd(5, 8)}s`, animationDelay: `${-rnd(0, 6)}s` },
        },
      ]);
      later(() => {
        aliveRef.current -= 1;
        setJellies((j) => j.filter((x) => x.id !== id));
      }, (dur + delay) * 1000 + 500);
    };

    const loop = () => {
      if (!alive) return;
      if (!document.hidden && aliveRef.current < JELLY_MAX) spawn();
      later(loop, rnd(...JELLY_GAP));
    };

    if (aliveRef.current < JELLY_MAX) spawn(0.4);
    later(loop, 20000);
    return () => {
      alive = false;
      aliveRef.current = 0;
      // Dọn luôn sứa đang trôi (cleanup của StrictMode/dev sẽ chạy lại effect, tránh còn sót con cũ).
      setJellies([]);
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  return (
    <>
      <div className="ocean-rays" />
      {jellies.map((j) => (
        <div key={j.id} className="jelly" style={j.style}>
          <div className="jelly-sway" style={j.sway}>
            <img src={`${import.meta.env.BASE_URL}sua-cong-nghe.svg`} alt="" aria-hidden="true" draggable={false} width="100%" height="100%" />
          </div>
        </div>
      ))}
    </>
  );
}
