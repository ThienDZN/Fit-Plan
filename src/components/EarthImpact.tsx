import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';

/**
 * Sự kiện nền mỗi lần mở app (bản 4.5):
 *  1. Trái Đất (ảnh thật NASA Blue Marble, phạm vi công cộng) hiện chính diện.
 *  2. Khoảng 20 giây sau, một thiên thạch (vẽ bằng canvas: đá xù xì, mặt trước
 *     nóng đỏ, quầng plasma, tàn lửa và khói) lao chậm tới.
 *  3. Va chạm: chớp sáng, vết nứt phát sáng lan khắp Trái Đất, sóng xung kích,
 *     tia lửa; Trái Đất vỡ thành các mảnh cắt từ chính ảnh thật, văng ra rồi
 *     co lại thành bụi mờ, tụ thành vành đai mảnh vụn mỏng (không che giao diện).
 *  4. Mặt Trăng (ảnh thật NASA LRO) quay quanh Trái Đất. Sau vụ nổ, một mảnh
 *     Trái Đất rực lửa văng trúng Mặt Trăng và làm nó nổ tung luôn.
 * Chỉ chạy một lần mỗi lần mở app; tắt khi người dùng chọn giảm chuyển động.
 */
type Phase = 'hidden' | 'earth' | 'incoming' | 'crack' | 'shatter' | 'after';

const EARTH_AT = 1000;
/** Thêm `?fx` vào địa chỉ để xem nhanh (thiên thạch tới sau 3 giây). */
const METEOR_AT =
  typeof location !== 'undefined' && new URLSearchParams(location.search).has('fx') ? 3000 : 20000;
/** Thiên thạch bay bao lâu (chậm để kịp thấy). */
const FLIGHT_MS = 6500;
/** Vết nứt sáng bao lâu trước khi vỡ. */
const CRACK_MS = 550;
/** Đường kính Trái Đất (px) và tâm (theo % màn hình). */
const EARTH_D = 150;
const EARTH_X = 0.5;
const EARTH_Y = 0.36;
/** Ảnh (NASA Blue Marble, bán cầu Đông): quả cầu chiếm ~88% khung; phóng to để bỏ viền đen. */
const IMG_SCALE = 113.6;
const EARTH_IMG = `${import.meta.env.BASE_URL}earth.jpg`;
const MOON_IMG = `${import.meta.env.BASE_URL}moon.jpg`;
/** Vành đai mảnh vụn sau vụ nổ (px) và độ nghiêng. */
const RING_RX = 112;
const RING_RY = 24;
const RING_TILT = (-12 * Math.PI) / 180;
/** Quỹ đạo Mặt Trăng (px), một vòng bao lâu (ms). */
const MOON_RX = 132;
const MOON_RY = 34;
const MOON_PERIOD = 36000;
/** Mảnh Trái Đất bay tới Mặt Trăng: phóng sau vụ nổ bao lâu, bay bao lâu (ms). */
const MOON_HIT_AFTER = 2500;
const PROJ_MS = 1700;

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Shard {
  id: number;
  /** Đa giác theo % khung Trái Đất. */
  poly: [number, number][];
  /** Trọng tâm (%). */
  cx: number;
  cy: number;
}

/**
 * Cắt hình tròn thành các mảnh khít nhau: chia theo góc (nan quạt) và theo
 * vòng, các đỉnh dùng chung có lệch ngẫu nhiên nên mảnh trông như vỡ thật.
 */
function makeShards(sectors = 8, rings = [0, 0.38, 0.72, 1.08]): Shard[] {
  const baseA = rnd(0, Math.PI * 2);
  const angles = Array.from({ length: sectors }, (_, i) => baseA + ((i + rnd(-0.28, 0.28)) / sectors) * Math.PI * 2);
  // Lưới đỉnh: V[j][i]; vòng 0 là tâm (lệch nhẹ).
  const center: [number, number] = [50 + rnd(-6, 6), 50 + rnd(-6, 6)];
  const V = rings.map((r, j) =>
    angles.map((a): [number, number] => {
      if (j === 0) return center;
      const rr = j === rings.length - 1 ? r : r * rnd(0.85, 1.15);
      const aa = a + (j === rings.length - 1 ? 0 : rnd(-0.12, 0.12));
      return [50 + Math.cos(aa) * rr * 50, 50 + Math.sin(aa) * rr * 50];
    }),
  );
  const out: Shard[] = [];
  let id = 0;
  for (let j = 0; j < rings.length - 1; j++) {
    for (let i = 0; i < sectors; i++) {
      const n = (i + 1) % sectors;
      const poly: [number, number][] =
        j === 0 ? [center, V[1][i], V[1][n]] : [V[j][i], V[j + 1][i], V[j + 1][n], V[j][n]];
      const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
      const cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
      out.push({
        id: id++,
        poly,
        cx,
        cy,
      });
    }
  }
  return out;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  kind: 'ember' | 'smoke' | 'spark' | 'dust';
}

/** Vẽ một khối đá xù xì (cố định hình dạng) tại gốc toạ độ, mặt nóng hướng theo `dir`. */
function makeRock(): [number, number][] {
  const n = 11;
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const r = rnd(0.72, 1.08);
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
}

export default function EarthImpact() {
  const [phase, setPhase] = useState<Phase>('hidden');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const shardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const shards = useMemo(() => makeShards(), []);
  const moonShards = useMemo(() => makeShards(6, [0, 0.55, 1.08]), []);
  /** 'orbit' → 'hit' (đang nổ) → 'gone'. */
  const [moonState, setMoonState] = useState<'orbit' | 'hit' | 'gone'>('orbit');
  const moonStateRef = useRef<'orbit' | 'hit' | 'gone'>('orbit');
  useEffect(() => {
    moonStateRef.current = moonState;
  }, [moonState]);
  /** Chỗ Mặt Trăng bị trúng (để vẽ vụ nổ đúng chỗ). */
  const [wreckAt, setWreckAt] = useState({ x: 0, y: 0 });
  /** Mốc quỹ đạo Mặt Trăng, để ngắm bắn trước. */
  const moonT0 = useRef(0);
  const [proj, setProj] = useState<{ x: number; y: number; angle: number } | null>(null);
  const projRef = useRef<HTMLDivElement>(null);
  const moonShardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const particles = useRef<Particle[]>([]);
  const meteor = useRef<{ t0: number; rock: [number, number][]; spin: number } | null>(null);
  const raf = useRef(0);
  const shattered = useRef(false);
  const burst = useRef(false);

  // Mốc thời gian (chỉ một lần mỗi lần mở app).
  useEffect(() => {
    if (reducedMotion()) return;
    const t: number[] = [];
    t.push(window.setTimeout(() => setPhase('earth'), EARTH_AT));
    t.push(
      window.setTimeout(() => {
        meteor.current = { t0: performance.now(), rock: makeRock(), spin: rnd(-2, 2) };
        setPhase('incoming');
      }, METEOR_AT),
    );
    t.push(window.setTimeout(() => setPhase('crack'), METEOR_AT + FLIGHT_MS));
    t.push(window.setTimeout(() => setPhase('shatter'), METEOR_AT + FLIGHT_MS + CRACK_MS));
    t.push(window.setTimeout(() => setPhase('after'), METEOR_AT + FLIGHT_MS + CRACK_MS + 3500));
    return () => {
      t.forEach((x) => window.clearTimeout(x));
      cancelAnimationFrame(raf.current);
    };
  }, []);

  // Vòng vẽ canvas: thiên thạch + tàn lửa + khói + tia lửa vụ nổ.
  useEffect(() => {
    if (phase !== 'incoming' && phase !== 'crack' && phase !== 'shatter') return;
    const cv = canvasRef.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => {
      cv.width = window.innerWidth * dpr;
      cv.height = window.innerHeight * dpr;
    };
    resize();
    window.addEventListener('resize', resize);

    if (phase === 'crack' && !burst.current) {
      burst.current = true;
      // Tia lửa + bụi bắn ra từ điểm va chạm.
      const ex = window.innerWidth * EARTH_X;
      const ey = window.innerHeight * EARTH_Y;
      for (let i = 0; i < 110; i++) {
        const a = rnd(0, Math.PI * 2);
        const sp = rnd(60, 520);
        particles.current.push({
          x: ex + Math.cos(a) * 20,
          y: ey + Math.sin(a) * 20,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 0,
          max: rnd(0.6, 1.8),
          size: rnd(0.8, 2.4),
          kind: i % 4 === 0 ? 'dust' : 'spark',
        });
      }
    }

    let last = performance.now();
    const W = () => window.innerWidth;
    const H = () => window.innerHeight;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W(), H());

      // Thiên thạch.
      const m = meteor.current;
      if (phase === 'incoming' && m) {
        const t = Math.min(1, (now - m.t0) / FLIGHT_MS);
        const e = t * t * (1.4 - 0.4 * t); // chậm lúc đầu, nhanh dần
        const sx = W() + 80;
        const sy = -H() * 0.18;
        const tx = W() * EARTH_X;
        const ty = H() * EARTH_Y;
        const x = sx + (tx - sx) * e;
        const y = sy + (ty - sy) * e;
        const dirX = tx - sx;
        const dirY = ty - sy;
        const len = Math.hypot(dirX, dirY) || 1;
        const ux = dirX / len;
        const uy = dirY / len;
        const r = 5 + 11 * e; // to dần khi tới gần
        // Tàn lửa + khói phía sau.
        for (let k = 0; k < 4; k++) {
          particles.current.push({
            x: x - ux * r * 0.6 + rnd(-r, r) * 0.5,
            y: y - uy * r * 0.6 + rnd(-r, r) * 0.5,
            vx: -ux * rnd(40, 140) + rnd(-25, 25),
            vy: -uy * rnd(40, 140) + rnd(-25, 25),
            life: 0,
            max: rnd(0.35, 0.9),
            size: rnd(0.8, 2.2) * (r / 10),
            kind: 'ember',
          });
        }
        if (Math.random() < 0.7) {
          particles.current.push({
            x: x - ux * r,
            y: y - uy * r,
            vx: -ux * rnd(10, 40) + rnd(-10, 10),
            vy: -uy * rnd(10, 40) + rnd(-10, 10),
            life: 0,
            max: rnd(1.2, 2.2),
            size: r * rnd(0.6, 1.1),
            kind: 'smoke',
          });
        }
        drawParticles(ctx, particles.current, dt, ['smoke']);
        // Quầng plasma kéo dài theo hướng bay.
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.atan2(uy, ux));
        const glow = ctx.createRadialGradient(0, 0, r * 0.3, -r * 1.2, 0, r * 4.2);
        glow.addColorStop(0, 'rgba(255, 230, 170, 0.85)');
        glow.addColorStop(0.35, 'rgba(255, 120, 30, 0.45)');
        glow.addColorStop(1, 'rgba(255, 60, 0, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.ellipse(-r * 1.2, 0, r * 4.2, r * 1.9, 0, 0, Math.PI * 2);
        ctx.fill();
        // Khối đá: lõi tối, mặt trước (hướng bay) nóng đỏ.
        ctx.rotate(m.spin * t);
        const rock = ctx.createLinearGradient(-r, 0, r, 0);
        rock.addColorStop(0, '#1b1410');
        rock.addColorStop(0.55, '#4a2a18');
        rock.addColorStop(0.85, '#ff7a1a');
        rock.addColorStop(1, '#fff0c0');
        ctx.fillStyle = rock;
        ctx.beginPath();
        m.rock.forEach(([px, py], i) => (i ? ctx.lineTo(px * r, py * r) : ctx.moveTo(px * r, py * r)));
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        drawParticles(ctx, particles.current, dt, ['ember']);
      } else {
        drawParticles(ctx, particles.current, dt, ['smoke', 'dust', 'ember', 'spark']);
      }
      particles.current = particles.current.filter((p) => p.life < p.max);
      if (phase === 'incoming' || particles.current.length > 0) raf.current = requestAnimationFrame(frame);
      else ctx.clearRect(0, 0, W(), H());
    };
    raf.current = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf.current);
      window.removeEventListener('resize', resize);
    };
  }, [phase]);

  // Vỡ: mảnh văng ra theo hướng từ tâm, giảm tốc dần rồi lơ lửng (CSS trôi mãi).
  useEffect(() => {
    if (phase !== 'shatter' || shattered.current) return;
    shattered.current = true;
    shards.forEach((s, i) => {
      const el = shardRefs.current[i];
      if (!el || typeof el.animate !== 'function') return;
      const dx = s.cx - 50;
      const dy = s.cy - 50;
      const d = Math.hypot(dx, dy) || 1;
      const dist = rnd(20, 60) + d * 0.9;
      const tx = (dx / d) * dist + rnd(-12, 12);
      const ty = (dy / d) * dist * 0.85 + rnd(-12, 12);
      // Mảnh văng ra, nhỏ lại (vỡ vụn) và tối dần như đá trôi trong bóng tối.
      const explode = rnd(3000, 4200);
      const spin = rnd(-75, 75);
      const shrink = rnd(0.32, 0.5);
      const fade = rnd(0.5, 0.75);
      el.animate(
        [
          { transform: 'translate(0, 0) rotate(0deg) scale(1)', opacity: 1 },
          { transform: `translate(${tx}px, ${ty}px) rotate(${spin}deg) scale(${shrink})`, opacity: fade },
        ],
        { duration: explode, easing: 'cubic-bezier(0.1, 0.75, 0.25, 1)', fill: 'forwards', delay: 0 },
      );
      // Rồi co thành bụi nhỏ, mờ, tụ vào vành đai mỏng quanh chỗ Trái Đất cũ.
      const th = (i / shards.length) * Math.PI * 2 + rnd(-0.15, 0.15);
      const ex = Math.cos(th) * RING_RX * rnd(0.85, 1.12);
      const ey = Math.sin(th) * RING_RY * rnd(0.8, 1.2);
      const rx = ex * Math.cos(RING_TILT) - ey * Math.sin(RING_TILT);
      const ry = ex * Math.sin(RING_TILT) + ey * Math.cos(RING_TILT);
      const off = (v: number) => ((v - 50) / 100) * EARTH_D;
      el.animate(
        [
          { transform: `translate(${tx}px, ${ty}px) rotate(${spin}deg) scale(${shrink})`, opacity: fade },
          {
            transform: `translate(${rx - off(s.cx)}px, ${ry - off(s.cy)}px) rotate(${spin * 2}deg) scale(${rnd(0.1, 0.18)})`,
            opacity: rnd(0.35, 0.6),
          },
        ],
        { duration: rnd(8000, 11000), easing: 'ease-in-out', fill: 'forwards', delay: explode },
      );
    });
    rootRef.current?.animate(
      [
        { transform: 'translate(0,0)' },
        { transform: 'translate(-8px,5px)' },
        { transform: 'translate(7px,-6px)' },
        { transform: 'translate(-4px,-3px)' },
        { transform: 'translate(0,0)' },
      ],
      { duration: 700, easing: 'ease-out' },
    );
  }, [phase, shards]);

  // Mặt Trăng quay quanh: nửa xa thì nhỏ, tối và nằm sau Trái Đất.
  const moonRef = useRef<HTMLDivElement>(null);
  const shown = phase !== 'hidden';
  useEffect(() => {
    if (!shown) return;
    let id = 0;
    moonT0.current = performance.now() - rnd(0, MOON_PERIOD);
    const tick = (now: number) => {
      const el = moonRef.current;
      // Đã trúng đạn thì đứng yên tại chỗ nổ.
      if (el && moonStateRef.current === 'orbit') {
        const { x, y, a } = moonAt(now, moonT0.current);
        const front = Math.sin(a); // > 0: phía trước Trái Đất
        el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${(0.82 + 0.18 * front).toFixed(3)})`;
        el.style.zIndex = front > 0 ? '3' : '0';
        el.style.opacity = (0.75 + 0.25 * front).toFixed(2);
      }
      // Mặt Trăng đã nổ thì dừng vòng lặp cho nhẹ máy.
      if (moonStateRef.current === 'orbit') id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [shown]);

  // Sau vụ nổ: phóng một mảnh Trái Đất rực lửa tới chỗ Mặt Trăng sẽ có mặt.
  useEffect(() => {
    if (phase !== 'shatter') return;
    const t = window.setTimeout(() => {
      const hitAt = performance.now() + PROJ_MS;
      const { x, y } = moonAt(hitAt, moonT0.current);
      setProj({ x, y, angle: (Math.atan2(y, x) * 180) / Math.PI });
      window.setTimeout(() => {
        moonStateRef.current = 'hit';
        setWreckAt({ x, y });
        setProj(null);
        setMoonState('hit');
      }, PROJ_MS);
      window.setTimeout(() => setMoonState('gone'), PROJ_MS + 2600);
    }, MOON_HIT_AFTER);
    return () => window.clearTimeout(t);
  }, [phase]);

  // Bay mảnh đạn.
  useEffect(() => {
    if (!proj) return;
    projRef.current?.animate(
      [
        { transform: 'translate(0px, 0px) scale(0.6)' },
        { transform: `translate(${proj.x}px, ${proj.y}px) scale(1)` },
      ],
      { duration: PROJ_MS, easing: 'cubic-bezier(0.3, 0.2, 0.6, 1)', fill: 'forwards' },
    );
  }, [proj]);

  // Mặt Trăng vỡ: mảnh văng ngắn, rồi co thành bụi tụ vào vành đai.
  useEffect(() => {
    if (moonState !== 'hit') return;
    moonShards.forEach((s, i) => {
      const el = moonShardRefs.current[i];
      if (!el || typeof el.animate !== 'function') return;
      const dx = s.cx - 50;
      const dy = s.cy - 50;
      const d = Math.hypot(dx, dy) || 1;
      const dist = rnd(14, 40);
      const tx = (dx / d) * dist;
      const ty = (dy / d) * dist;
      const spin = rnd(-120, 120);
      el.animate(
        [
          { transform: 'translate(0,0) rotate(0deg) scale(1)', opacity: 1 },
          { transform: `translate(${tx}px, ${ty}px) rotate(${spin}deg) scale(0.6)`, opacity: 0.8 },
        ],
        { duration: 1600, easing: 'cubic-bezier(0.1, 0.75, 0.25, 1)', fill: 'forwards' },
      );
      el.animate(
        [
          { transform: `translate(${tx}px, ${ty}px) rotate(${spin}deg) scale(0.6)`, opacity: 0.8 },
          { transform: `translate(${tx * 2.2}px, ${ty * 1.4}px) rotate(${spin * 2}deg) scale(0.2)`, opacity: 0.4 },
        ],
        { duration: 7000, easing: 'ease-in-out', fill: 'forwards', delay: 1600 },
      );
    });
  }, [moonState, moonShards]);

  if (phase === 'hidden') return null;
  const broken = phase === 'shatter' || phase === 'after';
  const rootStyle = {
    '--ex': `${EARTH_X * 100}%`,
    '--ey': `${EARTH_Y * 100}%`,
    '--ed': `${EARTH_D}px`,
  } as CSSProperties;

  return (
    <div className="ei-root" ref={rootRef} aria-hidden="true" style={rootStyle}>
      {!broken && (
        <div className={`ei-earth${phase === 'crack' ? ' cracking' : ''}`}>
          <div className="ei-earth-img" style={{ backgroundImage: `url(${EARTH_IMG})`, backgroundSize: `${IMG_SCALE}%` }} />
          {phase === 'crack' && (
            <svg className="ei-cracks" viewBox="0 0 100 100" preserveAspectRatio="none">
              {shards.map((s) => (
                <polygon key={s.id} points={s.poly.map((p) => p.join(',')).join(' ')} />
              ))}
            </svg>
          )}
        </div>
      )}
      {broken && (
        <div className="ei-shards">
          {shards.map((s, i) => (
            <div
              key={s.id}
              ref={(el) => {
                shardRefs.current[i] = el;
              }}
              className="ei-shard-wrap"
              style={{ transformOrigin: `${s.cx}% ${s.cy}%` }}
            >
              <div
                className="ei-shard-img"
                style={
                  {
                    backgroundImage: `url(${EARTH_IMG})`,
                    backgroundSize: `${IMG_SCALE}%`,
                    clipPath: `polygon(${s.poly.map(([x, y]) => `${x}% ${y}%`).join(', ')})`,
                    transformOrigin: `${s.cx}% ${s.cy}%`,
                  } as CSSProperties
                }
              />
            </div>
          ))}
        </div>
      )}
      {(phase === 'crack' || phase === 'shatter') && (
        <div className="ei-blast">
          <span className="ei-flash" />
          <span className="ei-fireball" />
          <span className="ei-ring r1" />
          <span className="ei-ring r2" />
        </div>
      )}
      {broken && <span className="ei-dust" />}
      <div className="ei-moon-anchor">
        {moonState === 'orbit' && (
          <div className="ei-moon" ref={moonRef} style={{ backgroundImage: `url(${MOON_IMG})` }} />
        )}
        {proj && (
          <div ref={projRef} className="ei-proj">
            <span className="ei-proj-tail" style={{ transform: `rotate(${proj.angle + 180}deg)` }} />
            <span
              className="ei-proj-rock"
              style={{
                backgroundImage: `url(${EARTH_IMG})`,
                clipPath: `polygon(${shards[3].poly.map(([x, y]) => `${x}% ${y}%`).join(', ')})`,
              }}
            />
          </div>
        )}
        {moonState !== 'orbit' && (
          <div className="ei-moon-wreck" style={{ transform: `translate(${wreckAt.x}px, ${wreckAt.y}px)` }}>
            {moonState === 'hit' && (
              <>
                <span className="ei-moon-flash" />
                <span className="ei-moon-fire" />
                <span className="ei-moon-ring" />
              </>
            )}
            {moonShards.map((s, i) => (
              <div
                key={s.id}
                ref={(el) => {
                  moonShardRefs.current[i] = el;
                }}
                className="ei-moon-shard"
                style={{
                  backgroundImage: `url(${MOON_IMG})`,
                  clipPath: `polygon(${s.poly.map(([x, y]) => `${x}% ${y}%`).join(', ')})`,
                  transformOrigin: `${s.cx}% ${s.cy}%`,
                }}
              />
            ))}
          </div>
        )}
      </div>
      <canvas ref={canvasRef} className="ei-canvas" />
    </div>
  );
}

/** Vị trí Mặt Trăng trên quỹ đạo nghiêng tại thời điểm `now` (so với tâm Trái Đất). */
function moonAt(now: number, t0: number): { x: number; y: number; a: number } {
  const a = ((now - t0) / MOON_PERIOD) * Math.PI * 2;
  const ex = Math.cos(a) * MOON_RX;
  const ey = Math.sin(a) * MOON_RY;
  return {
    x: ex * Math.cos(RING_TILT) - ey * Math.sin(RING_TILT),
    y: ex * Math.sin(RING_TILT) + ey * Math.cos(RING_TILT),
    a,
  };
}

/** Cập nhật + vẽ hạt theo loại. */
function drawParticles(ctx: CanvasRenderingContext2D, list: Particle[], dt: number, kinds: Particle['kind'][]) {
  for (const p of list) {
    if (!kinds.includes(p.kind)) continue;
    p.life += dt;
    const k = Math.min(1, p.life / p.max);
    const drag = p.kind === 'smoke' ? 0.9 : p.kind === 'spark' ? 0.965 : 0.94;
    p.vx *= drag;
    p.vy *= drag;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'smoke') {
      const r = p.size * (1 + k * 2.5);
      ctx.fillStyle = `rgba(120, 110, 125, ${0.22 * (1 - k)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'dust') {
      ctx.fillStyle = `rgba(190, 170, 150, ${0.5 * (1 - k)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 + k), 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Tàn lửa / tia lửa: trắng vàng -> cam -> đỏ, mờ dần.
      const g = Math.round(240 - 170 * k);
      const b = Math.round(190 - 190 * k);
      ctx.fillStyle = `rgba(255, ${g}, ${b}, ${1 - k})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 - k * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
