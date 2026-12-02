import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { sfx, stoneDrop } from '../audio/sfx';
import { STR } from '../strings';
import { onPreview, onReward, recentTap } from './fxBus';

/**
 * Hiệu ứng toàn app: thông báo nhận tinh thạch (luôn có) và 4 hiệu ứng mua
 * trong shop, mỗi cái một kiểu hẳn:
 *  - Nổ tinh thạch: tinh thạch văng ra khi nhận thưởng.
 *  - Vệt plasma: dải sáng đổi màu bám theo ngón tay (canvas).
 *  - Mưa sao băng: sao băng có đầu sáng bay chéo qua nền.
 *  - Cực quang: dải sáng xanh tím uốn lượn ở nền trên.
 *  - Sóng chạm: vòng sóng lan ra từ chỗ chạm.
 *  - Bụi tinh vân: đốm sáng lơ lửng trôi lên.
 *  - Quét radar: vạch sáng quét từ trên xuống định kỳ.
 * Nơi khác gọi `emitReward(n)` / `previewEffect(id)` trong fxBus.
 */

/** Viên tinh thạch không gian (lục giác dài, có mặt cắt). */
/**
 * Tinh thạch: tinh thể tím kéo dài có vết nứt hồng phát sáng (file SVG riêng của
 * người dùng, public/icon-tinh-thach.svg). Dùng như ảnh để id gradient trong file
 * không đụng id của icon khác trên trang.
 */
export function CrystalIcon({ size = 16 }: { size?: number }) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}icon-tinh-thach.svg`}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      draggable={false}
      className="crystal-icon"
    />
  );
}

const BURST = 18;
const METEORS = 5;
const FIREFLIES = 16;
/** Xem thử một hiệu ứng trong bao lâu. */
const PREVIEW_MS = 6000;

interface Particle {
  dx: number;
  dy: number;
  r: number;
  delay: number;
  size: number;
}

/** Vị trí bay của các viên tinh thạch, tạo một lần mỗi lần nổ. */
function makeBurst(): Particle[] {
  return Array.from({ length: BURST }, (_, i) => {
    const a = (i / BURST) * Math.PI * 2 + Math.random() * 0.3;
    const d = 90 + Math.random() * 110;
    return {
      dx: Math.cos(a) * d,
      dy: Math.sin(a) * d,
      r: Math.round(Math.random() * 540 - 270),
      delay: Math.random() * 0.08,
      size: 12 + Math.round(Math.random() * 10),
    };
  });
}

/**
 * Vệt plasma: lưu các điểm ngón tay đi qua, mỗi khung hình vẽ lại dải sáng
 * mỏng dần theo tuổi, màu chạy theo thời gian. Không có điểm nào thì dừng
 * vòng vẽ để không tốn pin.
 */
function usePlasmaTrail(canvasRef: React.RefObject<HTMLCanvasElement | null>, on: boolean) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!on || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => {
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
    };
    resize();
    const LIFE = 420;
    const pts: { x: number; y: number; t: number }[] = [];
    let raf = 0;
    let down = false;

    const draw = (now: number) => {
      while (pts.length && now - pts[0].t > LIFE) pts.shift();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (pts.length > 1) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        for (let i = 1; i < pts.length; i++) {
          const p = pts[i];
          const q = pts[i - 1];
          const life = 1 - (now - p.t) / LIFE;
          const hue = (now / 6 + i * 4) % 360;
          ctx.strokeStyle = `hsla(${hue}, 100%, 65%, ${life * 0.55})`;
          ctx.lineWidth = (4 + life * 14) * dpr;
          ctx.beginPath();
          ctx.moveTo(q.x * dpr, q.y * dpr);
          ctx.lineTo(p.x * dpr, p.y * dpr);
          ctx.stroke();
          ctx.strokeStyle = `rgba(255,255,255,${life * 0.9})`;
          ctx.lineWidth = (1 + life * 3) * dpr;
          ctx.stroke();
        }
      }
      raf = pts.length ? requestAnimationFrame(draw) : 0;
    };
    const add = (x: number, y: number) => {
      pts.push({ x, y, t: performance.now() });
      if (pts.length > 60) pts.shift();
      raf ||= requestAnimationFrame(draw);
    };
    const onDown = (e: PointerEvent) => {
      down = true;
      add(e.clientX, e.clientY);
    };
    const onMove = (e: PointerEvent) => {
      if (down || e.pointerType === 'mouse') add(e.clientX, e.clientY);
    };
    const onUp = () => {
      down = false;
    };
    window.addEventListener('resize', resize);
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    window.addEventListener('pointercancel', onUp, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [canvasRef, on]);
}

/**
 * Sóng chạm = viên đá rơi xuống nước: tại chỗ chạm có tia sáng va chạm, một tia nước nhỏ vọt
 * lên rồi rơi, vòng "vương miện" những giọt nước bắn ra theo đường parabol, và 4 vòng sóng
 * elip (nhìn nghiêng mặt nước) lan dần, mờ dần theo thứ tự. Nét sóng giữ mảnh khi lan rộng
 * (vector-effect: non-scaling-stroke). Chỉ dùng transform/opacity qua Web Animations.
 */
const SVG_NS = 'http://www.w3.org/2000/svg';

function useStoneDrop(layerRef: React.RefObject<HTMLDivElement | null>, on: boolean) {
  useEffect(() => {
    const layer = layerRef.current;
    if (!on || !layer || typeof Element === 'undefined' || !('animate' in Element.prototype) || reduceMotion()) return;
    const onDown = (e: PointerEvent) => {
      const x = Math.round(e.clientX);
      const y = Math.round(e.clientY);
      const W = 360;
      const H = 210;

      // --- Sóng: 4 vòng elip, vòng đầu sáng nhất.
      const svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('class', 'sd-rings');
      svg.setAttribute('width', String(W));
      svg.setAttribute('height', String(H));
      svg.setAttribute('viewBox', `${-W / 2} ${-H / 2} ${W} ${H}`);
      svg.style.left = `${x}px`;
      svg.style.top = `${y}px`;
      layer.appendChild(svg);
      for (let i = 0; i < 4; i++) {
        const ring = document.createElementNS(SVG_NS, 'ellipse');
        ring.setAttribute('rx', String(W / 2 - 6));
        ring.setAttribute('ry', String((H / 2 - 4) * 0.98));
        ring.setAttribute('class', 'sd-ring');
        svg.appendChild(ring);
        ring.animate(
          [
            { transform: 'scale(0.06)', opacity: 1 - i * 0.08, offset: 0 },
            { opacity: 0.95 - i * 0.12, offset: 0.5 },
            { transform: 'scale(1)', opacity: 0, offset: 1 },
          ],
          { duration: 1100 + i * 100, delay: i * 150, easing: 'cubic-bezier(0.12, 0.6, 0.3, 1)', fill: 'both' },
        );
      }
      // Tia sáng lúc đá chạm nước.
      const flash = document.createElementNS(SVG_NS, 'ellipse');
      flash.setAttribute('rx', '20');
      flash.setAttribute('ry', '10');
      flash.setAttribute('class', 'sd-flash');
      svg.appendChild(flash);
      flash.animate(
        [
          { transform: 'scale(0.4)', opacity: 1 },
          { transform: 'scale(1.6)', opacity: 0 },
        ],
        { duration: 260, easing: 'ease-out', fill: 'both' },
      );
      window.setTimeout(() => svg.remove(), 1600);

      // --- Nước bắn: vòng vương miện (parabol) + một tia giữa.
      const splash = (cls: string, w: number, h: number, vx: number, vy: number, T: number) => {
        const d = document.createElement('span');
        d.className = cls;
        d.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
        layer.appendChild(d);
        const G = 190; // "trọng lực" px/s²
        const frames = Array.from({ length: 9 }, (_, k) => {
          const t = k / 8;
          const sec = t * T;
          const px = vx * sec;
          const py = -(vy * sec - 0.5 * G * sec * sec) * 0.8; // 0.8: nhìn nghiêng nên thấp hơn
          const fade = t > 0.82 ? Math.max(0, 1 - (t - 0.82) / 0.18) : 1;
          return {
            transform: `translate(calc(-50% + ${px.toFixed(1)}px), calc(-50% + ${py.toFixed(1)}px)) scale(${(1 - t * 0.35).toFixed(2)})`,
            opacity: fade,
            offset: t,
          };
        });
        const a = d.animate(frames, { duration: T * 1000, easing: 'linear', fill: 'both' });
        a.onfinish = () => d.remove();
      };
      const n = 12;
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2 + Math.random() * 0.4;
        const sp = 30 + Math.random() * 30;
        const size = 3.6 + Math.random() * 3.6;
        splash('sd-drop', size, size * 1.25, Math.cos(ang) * sp, 52 + Math.random() * 34 + Math.abs(Math.sin(ang)) * 10, 0.62 + Math.random() * 0.22);
      }
      splash('sd-jet', 4.5, 17, 0, 130, 0.85);
      stoneDrop();
    };
    window.addEventListener('pointerdown', onDown, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', onDown);
      layer.replaceChildren();
    };
  }, [layerRef, on]);
}

interface Flight {
  key: number;
  from: { x: number; y: number };
  to: { x: number; y: number };
  count: number;
}

/** Đích bay: ô số dư trên đầu trang nếu đang thấy được, không thì chỗ thông báo +N. */
function walletPoint(): { x: number; y: number } {
  const chip = document.querySelector('.crystal-chip');
  if (chip) {
    const r = chip.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const hit = r.width > 0 && y > 0 && y < window.innerHeight ? document.elementFromPoint(x, y) : null;
    if (hit && chip.contains(hit)) return { x: r.left + 16, y };
  }
  return { x: window.innerWidth / 2, y: 90 };
}

function bumpWallet() {
  const chip = document.querySelector('.crystal-chip');
  chip?.animate?.(
    [
      { transform: 'scale(1)', boxShadow: '0 0 14px rgba(56, 232, 255, 0.18)' },
      { transform: 'scale(1.18)', boxShadow: '0 0 26px rgba(158, 246, 255, 0.85)' },
      { transform: 'scale(1)', boxShadow: '0 0 14px rgba(56, 232, 255, 0.18)' },
    ],
    { duration: 260, easing: 'ease-out' },
  );
}

/**
 * Hiệu ứng thu thập: từng viên tinh thạch bật ra từ chỗ vừa bấm, toả ra
 * một chút rồi bị hút cong về ví; mỗi viên tới nơi thì ví nảy lên.
 * Dùng Web Animations (transform + opacity) nên nhẹ, không làm lag.
 */
function CrystalFlight({ flight, onDone }: { flight: Flight; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  // Giữ callback trong ref: render lại (đổi hàm) không được chạy lại hiệu ứng.
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const { from, to } = flight;
    const items = Array.from(root.children) as HTMLElement[];
    let left = items.length;
    const anims = items.map((el, i) => {
      const ang = (i / items.length) * Math.PI * 2 + Math.random() * 0.6;
      const spread = 34 + Math.random() * 30;
      const sx = from.x + Math.cos(ang) * spread;
      const sy = from.y + Math.sin(ang) * spread - 18;
      // Điểm uốn: lệch sang ngang để đường bay cong chứ không thẳng.
      const mx = (sx + to.x) / 2 + (i % 2 ? 60 : -60) * Math.random();
      const my = Math.min(sy, to.y) + (sy - to.y) * 0.25;
      const a = el.animate(
        [
          { transform: `translate(${from.x}px, ${from.y}px) scale(0.3) rotate(0deg)`, opacity: 0 },
          { transform: `translate(${sx}px, ${sy}px) scale(1.15) rotate(${ang * 40}deg)`, opacity: 1, offset: 0.28 },
          { transform: `translate(${mx}px, ${my}px) scale(0.95) rotate(${ang * 80}deg)`, opacity: 1, offset: 0.62 },
          { transform: `translate(${to.x}px, ${to.y}px) scale(0.45) rotate(${ang * 120}deg)`, opacity: 0.9 },
        ],
        { duration: 950, delay: i * 70, easing: 'cubic-bezier(0.45, 0, 0.7, 1)', fill: 'both' },
      );
      a.onfinish = () => {
        el.style.visibility = 'hidden';
        bumpWallet();
        if (--left === 0) done.current();
      };
      return a;
    });
    return () => anims.forEach((a) => a.cancel());
  }, [flight]);

  return (
    <div className="fx-collect" ref={ref} aria-hidden="true">
      {Array.from({ length: flight.count }, (_, i) => (
        <span key={i}>
          <CrystalIcon size={20} />
        </span>
      ))}
    </div>
  );
}

const reduceMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export default function FxLayer({ effects }: { effects: string[] }) {
  const [toast, setToast] = useState<{ amount: number; key: number } | null>(null);
  const [flights, setFlights] = useState<Flight[]>([]);
  const endFlight = useCallback((key: number) => setFlights((f) => f.filter((x) => x.key !== key)), []);
  const [burst, setBurst] = useState<{ key: number; parts: Particle[] } | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const has = (id: string) => effects.includes(id) || preview === id;
  const burstOn = effects.includes('fx-burst');
  const trailOn = has('fx-trail');
  const meteorOn = has('fx-meteor');
  const auroraOn = has('fx-aurora');
  const rippleOn = has('fx-ripple');
  const firefliesOn = has('fx-fireflies');
  const scanOn = has('fx-scan');
  const rippleRef = useRef<HTMLDivElement>(null);

  usePlasmaTrail(canvasRef, trailOn);
  useStoneDrop(rippleRef, rippleOn);

  useEffect(
    () =>
      onReward((amount) => {
        sfx('coin');
        setToast({ amount, key: Date.now() });
        if (!reduceMotion() && typeof Element !== 'undefined' && 'animate' in Element.prototype) {
          const from = recentTap() ?? { x: window.innerWidth / 2, y: window.innerHeight * 0.6 };
          const flight = { key: Date.now(), from, to: walletPoint(), count: Math.min(12, Math.max(3, amount)) };
          setFlights((f) => [...f.slice(-2), flight]);
        }
        if (burstOn) setBurst({ key: Date.now(), parts: makeBurst() });
      }),
    [burstOn],
  );

  useEffect(
    () =>
      onPreview((id) => {
        if (id === 'fx-burst') {
          sfx('coin');
          setBurst({ key: Date.now(), parts: makeBurst() });
          return;
        }
        setPreview(id);
      }),
    [],
  );

  useEffect(() => {
    if (!preview) return;
    const t = window.setTimeout(() => setPreview(null), PREVIEW_MS);
    return () => window.clearTimeout(t);
  }, [preview]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!burst) return;
    const t = window.setTimeout(() => setBurst(null), 1400);
    return () => window.clearTimeout(t);
  }, [burst]);

  // Đang xem thử thì lớp nền nổi lên trên cả shop để thấy được.
  const front = preview ? ' fx-front' : '';

  return createPortal(
    <>
      {auroraOn && (
        <div className={`fx-aurora${preview === 'fx-aurora' ? front : ''}`} aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      )}
      {meteorOn && (
        <div className={`fx-meteors${preview === 'fx-meteor' ? ` ${front} fast` : ''}`} aria-hidden="true">
          {Array.from({ length: METEORS }, (_, i) => (
            <span key={i} style={{ '--i': i } as React.CSSProperties} />
          ))}
        </div>
      )}
      {firefliesOn && (
        <div className={`fx-fireflies${preview === 'fx-fireflies' ? front : ''}`} aria-hidden="true">
          {Array.from({ length: FIREFLIES }, (_, i) => (
            <span
              key={i}
              style={{
                left: `${(i * 37) % 100}%`,
                width: 4 + (i % 3) * 2,
                height: 4 + (i % 3) * 2,
                animationDuration: `${14 + (i % 5) * 3}s`,
                animationDelay: `${-i * 1.9}s`,
              }}
            />
          ))}
        </div>
      )}
      {scanOn && (
        <div className={`fx-scan${preview === 'fx-scan' ? `${front} fast` : ''}`} aria-hidden="true">
          <span />
        </div>
      )}
      {rippleOn && <div className="fx-ripple" ref={rippleRef} aria-hidden="true" />}
      {trailOn && <canvas className="fx-plasma" ref={canvasRef} aria-hidden="true" />}
      {preview && (
        <div className="fx-preview-hint" role="status">
          {STR.shop.previewHint[preview] ?? ''}
        </div>
      )}
      {burst && (
        <div className="fx-burst" key={burst.key} aria-hidden="true">
          {burst.parts.map((p, i) => (
            <span
              key={i}
              style={
                {
                  '--dx': `${p.dx}px`,
                  '--dy': `${p.dy}px`,
                  '--r': `${p.r}deg`,
                  animationDelay: `${p.delay}s`,
                } as React.CSSProperties
              }
            >
              <CrystalIcon size={p.size} />
            </span>
          ))}
        </div>
      )}
      {flights.map((f) => (
        <CrystalFlight key={f.key} flight={f} onDone={() => endFlight(f.key)} />
      ))}
      {toast && (
        <div className="reward-toast" key={toast.key} role="status">
          <CrystalIcon size={22} />
          <span>
            <strong>+{toast.amount}</strong> {STR.shop.currency}
          </span>
        </div>
      )}
    </>,
    document.body,
  );
}
