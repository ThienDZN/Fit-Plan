import type { ReactNode } from 'react';
import type { LevelFxSpec, OrbShape, RayStyle, RimStyle, SparkShape } from './levelConfig';

/**
 * Hiệu ứng nâng cấp theo cấp tiến hóa, ghép theo lộ trình riêng của từng
 * skin (levelConfig.ts). Vẽ trong SVG của MascotForm (tâm C = 54).
 * Chuyển động bằng SMIL, chỉ chạy khi `animate`.
 */
const C = 54;

const spinT = (dur: number, reverse = false) => (
  <animateTransform
    attributeName="transform"
    type="rotate"
    from={`${reverse ? 360 : 0} ${C} ${C}`}
    to={`${reverse ? 0 : 360} ${C} ${C}`}
    dur={`${dur}s`}
    repeatCount="indefinite"
  />
);

function sparkPath(x: number, y: number, r: number) {
  return `M${x} ${y - r} L${x + r * 0.28} ${y - r * 0.28} L${x + r} ${y} L${x + r * 0.28} ${y + r * 0.28} L${x} ${y + r} L${x - r * 0.28} ${y + r * 0.28} L${x - r} ${y} L${x - r * 0.28} ${y - r * 0.28} Z`;
}

function star5(x: number, y: number, r: number): string {
  return Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    return `${(x + Math.cos(a) * rr).toFixed(1)},${(y + Math.sin(a) * rr).toFixed(1)}`;
  }).join(' ');
}

// ---------------------------------------------------------------- Viền

function Rim({ style, color }: { style: RimStyle; color: string }) {
  const R = 57;
  switch (style) {
    case 'dashed':
      return <circle cx={C} cy={C} r={R} fill="none" stroke={color} strokeWidth="2" strokeDasharray="2 5" strokeLinecap="round" />;
    case 'double':
      return (
        <g fill="none" stroke={color}>
          <circle cx={C} cy={C} r={R} strokeWidth="1.6" />
          <circle cx={C} cy={C} r={R + 4} strokeWidth="0.8" strokeOpacity="0.7" />
        </g>
      );
    case 'notch':
      return (
        <g fill={color}>
          {Array.from({ length: 24 }, (_, t) => (
            <path key={t} d={`M${C - 2.4} ${C - R + 1} L${C} ${C - R - 4} L${C + 2.4} ${C - R + 1} Z`} transform={`rotate(${t * 15} ${C} ${C})`} />
          ))}
        </g>
      );
    case 'pixel':
      return (
        <g fill={color}>
          {Array.from({ length: 16 }, (_, t) => (
            <rect key={t} x={C - 2.5} y={C - R - 3} width="5" height="5" transform={`rotate(${t * 22.5} ${C} ${C})`} />
          ))}
        </g>
      );
    case 'hex': {
      const pts = Array.from({ length: 6 }, (_, i) => {
        const a = (Math.PI / 3) * i - Math.PI / 2;
        return `${(C + Math.cos(a) * (R + 3)).toFixed(1)},${(C + Math.sin(a) * (R + 3)).toFixed(1)}`;
      }).join(' ');
      return (
        <g>
          <polygon points={pts} fill="none" stroke={color} strokeWidth="1.8" />
          {Array.from({ length: 6 }, (_, i) => {
            const a = (Math.PI / 3) * i - Math.PI / 2;
            return <circle key={i} cx={C + Math.cos(a) * (R + 3)} cy={C + Math.sin(a) * (R + 3)} r="2.4" fill={color} />;
          })}
        </g>
      );
    }
    case 'crystal':
      return (
        <g fill={color} fillOpacity="0.85" stroke="#ffffff" strokeWidth="0.5">
          {Array.from({ length: 12 }, (_, t) => (
            <path key={t} d={`M${C} ${C - R - 6} L${C + 3} ${C - R} L${C} ${C - R + 4} L${C - 3} ${C - R} Z`} transform={`rotate(${t * 30 + 15} ${C} ${C})`} />
          ))}
        </g>
      );
    case 'horizon':
      return (
        <g fill="none">
          <circle cx={C} cy={C} r={R} stroke={color} strokeWidth="4" strokeOpacity="0.35" />
          <circle cx={C} cy={C} r={R} stroke="#ffffff" strokeWidth="1" />
        </g>
      );
  }
}

// ---------------------------------------------------------------- Vật thể bay quanh

function Orb({ shape, color }: { shape: OrbShape; color: string }) {
  switch (shape) {
    case 'dot':
      return (
        <g>
          <circle r="4" fill={color} opacity="0.3" />
          <circle r="2.2" fill={color} />
        </g>
      );
    case 'block':
      return (
        <g>
          <rect x="-4" y="-4" width="8" height="8" fill={color} />
          <rect x="-4" y="-4" width="8" height="2.5" fill="#fff" opacity="0.4" />
        </g>
      );
    case 'flame':
      return (
        <g>
          <circle r="5" fill={color} opacity="0.35" />
          <path d="M0 -6 C3 -2 4 1 0 5 C-4 1 -3 -2 0 -6 Z" fill="#ffd36b" />
          <circle cy="1.5" r="1.6" fill="#fff6c2" />
        </g>
      );
    case 'star':
      return <polygon points={star5(0, 0, 5)} fill={color} stroke="#b8860b" strokeWidth="0.6" />;
    case 'coin':
      return (
        <g>
          <ellipse rx="4.4" ry="4.4" fill={color} stroke="#b8860b" strokeWidth="1" />
          <text y="2" fontSize="5.5" fontWeight="900" textAnchor="middle" fill="#8a5a00">
            ₫
          </text>
        </g>
      );
    case 'flake':
      return (
        <g stroke={color} strokeWidth="1" strokeLinecap="round">
          <line x1="-4.5" y1="0" x2="4.5" y2="0" />
          <line x1="-2.2" y1="-3.9" x2="2.2" y2="3.9" />
          <line x1="-2.2" y1="3.9" x2="2.2" y2="-3.9" />
        </g>
      );
    case 'talisman':
      return (
        <g>
          <rect x="-3.2" y="-6" width="6.4" height="12" rx="0.8" fill={color} stroke="#b45309" strokeWidth="0.6" />
          <path d="M0 -4 L0 4 M-1.8 -1.5 L1.8 -1.5 M-1.8 1.5 L1.8 1.5" stroke="#dc2626" strokeWidth="0.8" />
        </g>
      );
    case 'jet':
      return (
        <g>
          <path d="M7 0 L-5 -2 L-7 -6 L-8 -6 L-6 -1.5 L-8 0 L-6 1.5 L-8 6 L-7 6 L-5 2 Z" fill={color} stroke="#475569" strokeWidth="0.5" />
          <path d="M-8 0 L-13 0" stroke="#fb923c" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      );
    case 'cube':
      return (
        <g fill="none" stroke={color} strokeWidth="0.9">
          <rect x="-4" y="-2" width="6" height="6" fill={color} fillOpacity="0.15" />
          <path d="M-4 -2 L-2 -4 L4 -4 L2 -2 M2 4 L4 2 L4 -4" />
        </g>
      );
    case 'drone':
      return (
        <g>
          <path d="M-6 1 L6 1 L0 -4 Z" fill="#2b2f3a" stroke={color} strokeWidth="0.9" />
          <line x1="-8" y1="-0.5" x2="8" y2="-0.5" stroke={color} strokeWidth="0.9" />
          <circle cy="-0.5" r="1.2" fill={color} />
        </g>
      );
  }
}

function Orbiters({ shape, count, color, radius = 70, animate, seed }: { shape: OrbShape; count: number; color: string; radius?: number; animate: boolean; seed: number }) {
  const r = radius;
  const path = `M${C - r} ${C} A${r} ${r} 0 1 1 ${C + r} ${C} A${r} ${r} 0 1 1 ${C - r} ${C} Z`;
  const dur = 9 + (seed % 3) * 2;
  return (
    <g>
      {Array.from({ length: count }, (_, i) => {
        const ph = i / count;
        if (!animate) {
          const a = Math.PI + ph * Math.PI * 2;
          return (
            <g key={i} transform={`translate(${(C + Math.cos(a) * r).toFixed(1)} ${(C - Math.sin(a) * r).toFixed(1)})`}>
              <Orb shape={shape} color={color} />
            </g>
          );
        }
        return (
          <g key={i}>
            <animateMotion dur={`${dur}s`} begin={`${-ph * dur}s`} repeatCount="indefinite" path={path} rotate={shape === 'jet' ? 'auto' : '0'} />
            <Orb shape={shape} color={color} />
          </g>
        );
      })}
    </g>
  );
}

// ---------------------------------------------------------------- Tia sau lưng

function Rays({ style, color, animate }: { style: RayStyle; color: string; animate: boolean }) {
  const n = style === 'sun' ? 16 : style === 'wide' ? 8 : 12;
  const ray = (t: number): ReactNode => {
    const rot = `rotate(${(t * 360) / n} ${C} ${C})`;
    if (style === 'stepped')
      return <path key={t} d={`M${C - 3} ${C} V-6 H${C - 1} V-20 H${C + 1} V-6 H${C + 3} V${C} Z`} transform={rot} />;
    if (style === 'sun')
      return <path key={t} d={`M${C - 4} ${C} L${C} ${t % 2 ? -14 : -30} L${C + 4} ${C} Z`} transform={rot} />;
    if (style === 'wide') return <path key={t} d={`M${C - 9} ${C} L${C} -30 L${C + 9} ${C} Z`} transform={rot} />;
    return <path key={t} d={`M${C - 2.5} ${C} L${C} -34 L${C + 2.5} ${C} Z`} transform={rot} />;
  };
  return (
    <g fill={color} opacity="0.32">
      {animate && spinT(style === 'sun' ? 60 : 40)}
      {Array.from({ length: n }, (_, t) => ray(t))}
    </g>
  );
}

// ---------------------------------------------------------------- Khác

const SPARKS: [number, number, number][] = [
  [-10, 4, 3.4],
  [118, 18, 2.8],
  [-6, 104, 3],
  [114, 100, 3.6],
  [54, -26, 3.2],
  [126, 60, 2.6],
];

function Sparkles({ shape, color, animate }: { shape: SparkShape; color: string; animate: boolean }) {
  return (
    <g fill={color}>
      {SPARKS.map(([x, y, dur], i) => {
        const el =
          shape === 'square' ? (
            <rect x={x - 2.5} y={y - 2.5} width="5" height="5" />
          ) : shape === 'plus' ? (
            <path d={`M${x - 1} ${y - 4} h2 v3 h3 v2 h-3 v3 h-2 v-3 h-3 v-2 h3 Z`} />
          ) : (
            <path d={sparkPath(x, y, 5)} />
          );
        return (
          <g key={i} opacity={animate ? 0 : 0.85}>
            {animate && <animate attributeName="opacity" values="0;1;0" dur={`${dur}s`} begin={`${-i * 0.7}s`} repeatCount="indefinite" />}
            {el}
          </g>
        );
      })}
    </g>
  );
}

function MiniEye({ x, y, color, animate, delay }: { x: number; y: number; color: string; animate: boolean; delay: number }) {
  return (
    <g>
      {animate && <animateTransform attributeName="transform" type="translate" values="0 0; 0 -4; 0 0" dur="3s" begin={`${-delay}s`} repeatCount="indefinite" />}
      <path d={`M${x - 9} ${y} Q${x} ${y - 7} ${x + 9} ${y} Q${x} ${y + 7} ${x - 9} ${y} Z`} fill="#05020c" stroke={color} strokeWidth="1.6" />
      <circle cx={x} cy={y} r="2.8" fill={color}>
        {animate && <animate attributeName="r" values="2.8;2.8;0.4;2.8;2.8" keyTimes="0;0.9;0.94;0.98;1" dur="4s" begin={`${-delay}s`} repeatCount="indefinite" />}
      </circle>
    </g>
  );
}

/** Ngôi sao 4 cánh (lấp lánh) tâm (x, y). */
function glint(x: number, y: number, r: number) {
  return `M${x} ${y - r} L${x + r * 0.22} ${y - r * 0.22} L${x + r} ${y} L${x + r * 0.22} ${y + r * 0.22} L${x} ${y + r} L${x - r * 0.22} ${y + r * 0.22} L${x - r} ${y} L${x - r * 0.22} ${y - r * 0.22} Z`;
}

/** 5 ngọn thập tự trên vương miện: lệch ngang, độ cao (giữa cao nhất). */
const SPIRES: [number, number][] = [
  [-18, 10],
  [-9, 15],
  [0, 20],
  [9, 15],
  [18, 10],
];

/** Pha trắng vào màu để làm ánh sáng của vương miện cùng tông với skin. */
function tint(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(c + (255 - c) * k);
  return `rgb(${mix((n >> 16) & 255)},${mix((n >> 8) & 255)},${mix(n & 255)})`;
}

/**
 * Vương miện ánh sáng ĐỘI trên đỉnh đầu: vòng nghiêng ôm đỉnh + 5 ngọn thập
 * tự, đỉnh là sao 4 cánh. Toàn bộ theo màu của skin (lõi sáng pha nhạt).
 */
function Halo({ color, style = 'ring', animate }: { color: string; style?: 'ring' | 'crown' | 'pixel' | 'half'; animate: boolean }) {
  if (style === 'half') {
    // Nửa vương miện đội lệch bên phải đầu: 3 ngọn thập tự nghiêng.
    const light = tint(color, 0.6);
    const spires: [number, number][] = [
      [0, 13],
      [10, 17],
      [20, 13],
    ];
    return (
      <g transform={`rotate(22 ${C + 22} 12)`} strokeLinecap="round">
        <path d={`M${C + 4} 12 Q${C + 18} 15 ${C + 34} 12`} fill="none" stroke={color} strokeOpacity="0.5" strokeWidth="5" />
        <path d={`M${C + 4} 12 Q${C + 18} 15 ${C + 34} 12`} fill="none" stroke={light} strokeWidth="1.8" />
        {spires.map(([dx, h]) => {
          const x = C + 9 + dx;
          const y0 = 13;
          const top = y0 - h;
          return (
            <g key={dx}>
              <line x1={x} y1={y0} x2={x} y2={top} stroke={color} strokeOpacity="0.5" strokeWidth="4.5" />
              <line x1={x} y1={y0} x2={x} y2={top} stroke={light} strokeWidth="1.5" />
              <line x1={x - 3} y1={top + 4.5} x2={x + 3} y2={top + 4.5} stroke={light} strokeWidth="1.3" />
              <path d={glint(x, top, dx === 10 ? 4.8 : 3.8)} fill={light} stroke={color} strokeWidth="0.7">
                {animate && <animate attributeName="opacity" values="1;0.45;1" dur={`${1.5 + dx * 0.04}s`} repeatCount="indefinite" />}
              </path>
            </g>
          );
        })}
      </g>
    );
  }
  if (style === 'pixel')
    return (
      <g fill={color}>
        {animate && <animate attributeName="opacity" values="0.7;1;0.7" dur="2.4s" repeatCount="indefinite" />}
        <path d="M32 2 H76 V-6 H72 V-14 H68 V-6 H60 V-18 H48 V-6 H40 V-14 H36 V-6 H32 Z" />
      </g>
    );
  // Vòng ôm đỉnh đầu (thân tròn có đỉnh ở y ≈ 2).
  const baseY = 6;
  const RX = 22;
  const RY = 5;
  const light = tint(color, 0.55);
  return (
    <g strokeLinecap="round">
      <path d={`M${C - RX} ${baseY} A${RX} ${RY} 0 0 1 ${C + RX} ${baseY}`} fill="none" stroke={color} strokeOpacity="0.5" strokeWidth="2" />
      {SPIRES.map(([dx, h]) => {
        const x = C + dx;
        const y0 = baseY + RY * Math.sqrt(1 - (dx / RX) ** 2);
        const top = y0 - h;
        return (
          <g key={dx}>
            <line x1={x} y1={y0} x2={x} y2={top} stroke={color} strokeOpacity="0.45" strokeWidth="4.5" />
            <line x1={x} y1={y0} x2={x} y2={top} stroke={light} strokeWidth="1.5" />
            <line x1={x - 3} y1={top + 4.5} x2={x + 3} y2={top + 4.5} stroke={light} strokeWidth="1.3" />
            <path d={glint(x, top, dx === 0 ? 5 : 3.8)} fill={light} stroke={color} strokeWidth="0.7">
              {animate && <animate attributeName="opacity" values="1;0.5;1" dur={`${1.6 + Math.abs(dx) * 0.03}s`} repeatCount="indefinite" />}
            </path>
          </g>
        );
      })}
      <path d={`M${C - RX} ${baseY} A${RX} ${RY} 0 0 0 ${C + RX} ${baseY}`} fill="none" stroke={color} strokeOpacity="0.5" strokeWidth="5" />
      <path d={`M${C - RX} ${baseY} A${RX} ${RY} 0 0 0 ${C + RX} ${baseY}`} fill="none" stroke={light} strokeWidth="1.8" />
    </g>
  );
}

function Particles({ dir, color, square, animate }: { dir: 'up' | 'in'; color: string; square?: boolean; animate: boolean }) {
  if (!animate) return null;
  const xs = [10, 34, 72, 98, 54];
  return (
    <g fill={color}>
      {xs.map((x, i) => {
        const dur = 3 + i * 0.5;
        const values =
          dir === 'up'
            ? `${x} 104; ${x + 4} -30`
            : `${(C + Math.cos(i * 1.3) * 92).toFixed(0)} ${(C + Math.sin(i * 1.3) * 92).toFixed(0)}; ${C} ${C}`;
        return (
          <g key={i} opacity="0">
            <animateTransform attributeName="transform" type="translate" values={values} dur={`${dur}s`} begin={`${-i * 0.9}s`} repeatCount="indefinite" />
            <animate attributeName="opacity" values="0;1;0" dur={`${dur}s`} begin={`${-i * 0.9}s`} repeatCount="indefinite" />
            {square ? <rect x="-1.6" y="-1.6" width="3.2" height="3.2" /> : <circle r="1.7" />}
          </g>
        );
      })}
    </g>
  );
}

/** Thời lượng một vòng sóng và số vòng chạy so le. */
const RIPPLE_DUR = 3;
const RIPPLE_RINGS = 3;

/**
 * Sóng gợn ra (hoặc co rút vào tâm). Mỗi vòng hiện dần rồi tắt hẳn trước khi
 * lặp lại, nên điểm nối vòng lặp không bị giật/nháy; các vòng bắt đầu bằng
 * mốc âm để ngay khung đầu đã đủ vòng so le, không có lúc trống rồi bật ra.
 */
function Ripple({ color, inward, animate }: { color: string; inward?: boolean; animate: boolean }) {
  if (!animate) return null;
  const dur = `${RIPPLE_DUR}s`;
  return (
    <g fill="none" stroke={color} strokeWidth="1.5">
      {Array.from({ length: RIPPLE_RINGS }, (_, i) => {
        const begin = `${(-i * RIPPLE_DUR) / RIPPLE_RINGS}s`;
        return (
          <circle key={i} cx={C} cy={C} r={inward ? 88 : 52} opacity="0">
            <animate
              attributeName="r"
              values={inward ? '88;53' : '52;86'}
              calcMode="spline"
              keyTimes="0;1"
              keySplines={inward ? '0.45 0 0.75 1' : '0.25 0.6 0.4 1'}
              dur={dur}
              begin={begin}
              repeatCount="indefinite"
            />
            <animate
              attributeName="opacity"
              values={inward ? '0;0.75;0' : '0;0.65;0'}
              keyTimes={inward ? '0;0.6;1' : '0;0.15;1'}
              dur={dur}
              begin={begin}
              repeatCount="indefinite"
            />
          </circle>
        );
      })}
    </g>
  );
}

/** Cung lửa phun trào: các cung nhỏ trên viền, phồng xẹp theo nhịp. */
function Arcs({ color, animate }: { color: string; animate: boolean }) {
  return (
    <g fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round">
      {[20, 140, 250].map((rot, i) => (
        <g key={rot} transform={`rotate(${rot} ${C} ${C})`}>
          <path d={`M${C - 10} 3 Q${C} -16 ${C + 10} 3`}>
            {animate && <animate attributeName="d" values={`M${C - 10} 3 Q${C} -10 ${C + 10} 3;M${C - 10} 3 Q${C} -22 ${C + 10} 3;M${C - 10} 3 Q${C} -10 ${C + 10} 3`} dur={`${1.6 + i * 0.3}s`} repeatCount="indefinite" />}
          </path>
        </g>
      ))}
    </g>
  );
}

/** Tia quét xoay vòng (laser / radar / đèn pha). */
function Scan({ color, wide, animate }: { color: string; wide?: boolean; animate: boolean }) {
  const w = wide ? 14 : 5;
  return (
    <g opacity="0.45">
      {animate && spinT(wide ? 6 : 3.5)}
      <path d={`M${C} ${C} L${C - w} -22 L${C + w} -22 Z`} fill={color} />
    </g>
  );
}

/** Xung điện chạy dọc các đường mạch của Cyber Nhãn. */
function Circuit({ color, animate }: { color: string; animate: boolean }) {
  if (!animate) return null;
  const paths = ['M2 30 L-12 30 L-12 14', 'M106 78 L120 78 L120 94', 'M30 106 L30 118 L46 118', 'M78 2 L78 -10 L62 -10'];
  return (
    <g fill={color}>
      {paths.map((p, i) => (
        <circle key={i} r="2">
          <animateMotion dur="1.4s" begin={`${-i * 0.35}s`} repeatCount="indefinite" path={p} />
        </circle>
      ))}
    </g>
  );
}

function Icicles() {
  return (
    <g fill="#d9f6ff" stroke="#ffffff" strokeWidth="0.5" opacity="0.92">
      {[24, 36, 48, 60, 72, 84].map((x, i) => (
        <path key={x} d={`M${x - 3} ${C + 50 - Math.abs(x - C) * 0.35} L${x} ${C + 60 + (i % 2 ? 6 : 12) - Math.abs(x - C) * 0.35} L${x + 3} ${C + 50 - Math.abs(x - C) * 0.35} Z`} />
      ))}
    </g>
  );
}

function BigFlake({ animate }: { animate: boolean }) {
  return (
    <g stroke="#bff6ff" strokeOpacity="0.45" strokeWidth="3" strokeLinecap="round" fill="none">
      {animate && spinT(30)}
      {[0, 60, 120].map((r) => (
        <g key={r} transform={`rotate(${r} ${C} ${C})`}>
          <line x1={C} y1="-30" x2={C} y2="138" />
          <path d={`M${C - 10} -14 L${C} -4 L${C + 10} -14 M${C - 10} 122 L${C} 112 L${C + 10} 122`} />
        </g>
      ))}
    </g>
  );
}

function Gear({ big, animate }: { big?: boolean; animate: boolean }) {
  const R = big ? 74 : 64;
  const teeth = big ? 20 : 14;
  return (
    <g fill={big ? '#334155' : '#475569'} opacity={big ? 0.55 : 0.8}>
      {animate && spinT(big ? 24 : 14, !big)}
      <circle cx={C} cy={C} r={R - 4} fill="none" stroke={big ? '#64748b' : '#94a3b8'} strokeWidth="5" />
      {Array.from({ length: teeth }, (_, t) => (
        <rect key={t} x={C - 3} y={C - R - 3} width="6" height="8" rx="1" transform={`rotate(${(t * 360) / teeth} ${C} ${C})`} />
      ))}
    </g>
  );
}

/**
 * Cánh lông vũ: 7 lông dài xoè hình quạt + lớp lông phủ ngắn, vỗ nhẹ.
 * Cánh quỷ (demon): một bên trái, đen, rách, có khung xương và hắc khí.
 */
function Wings({ color, style = 'feather', animate }: { color: string; style?: 'feather' | 'demon'; animate: boolean }) {
  if (style === 'demon') {
    // Cánh lửa bóng tối bên trái: các lưỡi lửa đen vươn lên, viền tím–hồng, mũi lửa chập chờn.
    const sh: [number, number] = [14, 34];
    const tongues: { tip: [number, number]; w: number }[] = [
      { tip: [-4, -34], w: 9 },
      { tip: [-22, -24], w: 10 },
      { tip: [-33, -4], w: 10 },
      { tip: [-34, 20], w: 9 },
      { tip: [-26, 42], w: 8 },
    ];
    const tongue = (tip: [number, number], w: number, k: number) => {
      const [tx, ty] = tip;
      const mx = (sh[0] + tx) / 2;
      const my = (sh[1] + ty) / 2;
      // Lưỡi lửa cong: hai cạnh uốn lượn gặp nhau ở mũi nhọn.
      return `M${sh[0]} ${sh[1] - w / 2} Q${mx + w + k} ${my - w} ${tx} ${ty} Q${mx - w + k} ${my + w} ${sh[0]} ${sh[1] + w / 2} Z`;
    };
    return (
      <g>
        {animate && <animateTransform attributeName="transform" type="rotate" values={`0 ${sh[0]} ${sh[1]}; 4 ${sh[0]} ${sh[1]}; 0 ${sh[0]} ${sh[1]}`} dur="3s" repeatCount="indefinite" />}
        {tongues.map(({ tip, w }, i) => (
          <g key={i}>
            <path d={tongue(tip, w + 3, 0)} fill="#c026d3" opacity="0.3" />
            <path d={tongue(tip, w, 0)} fill="#0a0410" stroke="#e879f9" strokeWidth="1.1" strokeLinejoin="round">
              {animate && (
                <animate
                  attributeName="d"
                  values={`${tongue(tip, w, 0)};${tongue(tip, w, i % 2 ? 4 : -4)};${tongue(tip, w, 0)}`}
                  dur={`${1.2 + i * 0.2}s`}
                  repeatCount="indefinite"
                />
              )}
            </path>
          </g>
        ))}
        <circle cx={sh[0]} cy={sh[1]} r="5" fill="#0a0410" stroke="#e879f9" strokeWidth="1" />
      </g>
    );
  }
  const feathers = Array.from({ length: 7 }, (_, k) => {
    const ang = -160 + k * 16; // từ ngang ra sau lên trên
    const len = 50 + k * 6;
    return { ang, len };
  });
  const feather = (len: number, op: number) => (
    <path d={`M0 0 Q${len * 0.5} -6 ${len} 0 Q${len * 0.5} 5 0 0 Z`} fill={color} fillOpacity={op} stroke="#fffbea" strokeOpacity="0.9" strokeWidth="0.8" />
  );
  const wing = (
    <g>
      {feathers.map(({ ang, len }, k) => (
        <g key={k} transform={`translate(0 46) rotate(${ang})`}>
          {feather(len, 0.95 - k * 0.04)}
        </g>
      ))}
      {feathers.slice(1).map(({ ang, len }, k) => (
        <g key={`c${k}`} transform={`translate(0 46) rotate(${ang + 7})`}>
          {feather(len * 0.55, 0.95)}
        </g>
      ))}
    </g>
  );
  return (
    <g>
      {[-1, 1].map((e) => (
        // Gốc cánh ở mép thân (x≈14 / 94), xoè ra ngoài để không bị thân che.
        <g key={e} transform={e > 0 ? 'translate(94 0) scale(-1 1)' : 'translate(14 0)'}>
          {animate && <animateTransform attributeName="transform" type="rotate" values="0 0 46;-7 0 46;0 0 46" dur="2.6s" additive="sum" repeatCount="indefinite" />}
          {wing}
        </g>
      ))}
    </g>
  );
}

/**
 * Đại kiếm hư không đứng bên phải thân: bản rộng, mũi vát, một cạnh phát
 * sáng tím, sao 4 cánh lấp lánh trên lưỡi. Nhấp nhô theo nhịp riêng (khác thân).
 */
function GreatSword({ animate }: { animate: boolean }) {
  const x = 122;
  const top = 2;
  const end = 116;
  const w = 9;
  const blade = `M${x - w} ${top + 14} L${x + w} ${top + 14} L${x + w} ${end - 18} L${x - w + 2} ${end} L${x - w} ${end - 8} Z`;
  return (
    <g>
      {animate && (
        <animateTransform attributeName="transform" type="translate" values="0 0; 0 -5; 0 1; 0 0" keyTimes="0;0.45;0.8;1" dur="2.3s" repeatCount="indefinite" />
      )}
      <g transform={`rotate(6 ${x} 60)`}>
        {animate && <animateTransform attributeName="transform" type="rotate" values={`4 ${x} 60; 9 ${x} 60; 4 ${x} 60`} dur="3.7s" repeatCount="indefinite" />}
        {/* Quầng tím + lưỡi đen. */}
        <path d={blade} fill="#c026d3" opacity="0.3" transform={`translate(${-x * 0.06} ${-60 * 0.06}) scale(1.06)`} />
        <path d={blade} fill="#0c0612" stroke="#3b0764" strokeWidth="1" strokeLinejoin="round" />
        {/* Cạnh phát sáng. */}
        <path d={`M${x - w + 1.5} ${top + 16} L${x - w + 1.5} ${end - 9}`} stroke="#f5d0fe" strokeWidth="2" strokeLinecap="round">
          {animate && <animate attributeName="stroke-opacity" values="0.6;1;0.6" dur="1.6s" repeatCount="indefinite" />}
        </path>
        {/* Sao 4 cánh lấp lánh trên lưỡi. */}
        <path d={glint(x + 1, top + 32, 6)} fill="#fdf4ff">
          {animate && <animate attributeName="opacity" values="1;0.35;1" dur="1.3s" repeatCount="indefinite" />}
        </path>
        {/* Đốc ngang + cán quấn + chuôi. */}
        <rect x={x - 14} y={top + 9} width="28" height="5" rx="1.5" fill="#1e1b2e" stroke="#a78bfa" strokeWidth="0.8" />
        <rect x={x - 3} y={top - 8} width="6" height="17" rx="1.5" fill="#18181b" />
        {[0, 1, 2, 3].map((i) => (
          <line key={i} x1={x - 3} y1={top - 6 + i * 4} x2={x + 3} y2={top - 4.5 + i * 4} stroke="#6b21a8" strokeWidth="1" />
        ))}
        <circle cx={x} cy={top - 10.5} r="3" fill="#a21caf" stroke="#f5d0fe" strokeWidth="0.7" />
      </g>
    </g>
  );
}

function Laurel({ color }: { color: string }) {
  return (
    <g fill={color} stroke="#8a6d12" strokeWidth="0.4">
      {[-1, 1].map((e) => (
        <g key={e} transform={e > 0 ? `translate(${2 * C} 0) scale(-1 1)` : undefined}>
          {Array.from({ length: 7 }, (_, i) => {
            const a = Math.PI * (0.62 + i * 0.07);
            const x = C + Math.cos(a) * 62;
            const y = C + Math.sin(a) * 62;
            return <ellipse key={i} cx={x} cy={y} rx="5" ry="2.2" transform={`rotate(${(a * 180) / Math.PI + 60} ${x} ${y})`} />;
          })}
        </g>
      ))}
    </g>
  );
}

function Lens({ color, animate }: { color: string; animate: boolean }) {
  return (
    <g fill="none" stroke={color} strokeOpacity="0.6">
      {[
        [-30, 80, 18, 10],
        [40, 74, 14, 14],
      ].map(([tilt, rx, ry, dur], i) => (
        <g key={i} transform={`rotate(${tilt} ${C} ${C})`}>
          <ellipse cx={C} cy={C} rx={rx} ry={ry} strokeWidth="1.4" strokeDasharray="14 6" strokeDashoffset="0">
            {animate && <animate attributeName="stroke-dashoffset" values="0;-80" dur={`${dur}s`} repeatCount="indefinite" />}
          </ellipse>
        </g>
      ))}
    </g>
  );
}

function Comet({ animate }: { animate: boolean }) {
  const body = (
    <g>
      <path d="M0 0 L-26 -10 L-24 -6 Z" fill="#c4b5fd" opacity="0.6" />
      <circle r="2.6" fill="#ffffff" />
    </g>
  );
  if (!animate) return <g transform="translate(118 -10) rotate(25)">{body}</g>;
  return (
    <g opacity="0">
      <animateTransform attributeName="transform" type="translate" values="-40 -30; 150 60" dur="5s" repeatCount="indefinite" />
      <animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;0.05;0.45;0.5;1" dur="5s" repeatCount="indefinite" />
      <g transform="rotate(25)">{body}</g>
    </g>
  );
}

// ---------------------------------------------------------------- Hiệu ứng riêng theo skin

/** Cyber: mưa code đỏ đổ sau lưng. */
function CodeRain({ animate }: { animate: boolean }) {
  const cols = [-26, -12, 2, 16, 92, 106, 120, 134];
  const glyphs = ['01', 'f3', '7a', '0x', 'c4', '9e', '1b', 'd0'];
  return (
    <g fontFamily="ui-monospace, Menlo, Consolas, monospace" fontSize="5" fill="#ff2d55" opacity="0.55">
      {cols.map((x, i) => (
        <g key={x}>
          {animate && <animateTransform attributeName="transform" type="translate" values="0 -40; 0 150" dur={`${2.4 + (i % 3) * 0.6}s`} begin={`${-i * 0.4}s`} repeatCount="indefinite" />}
          {[0, 7, 14, 21].map((dy, k) => (
            <text key={k} x={x} y={(animate ? 0 : 20 + i * 9) + dy} opacity={1 - k * 0.22}>
              {glyphs[(i + k) % glyphs.length]}
            </text>
          ))}
        </g>
      ))}
    </g>
  );
}

/** Hư Không: tia phản lực bắn thẳng lên và xuống từ lỗ đen. */
function Jets({ animate }: { animate: boolean }) {
  return (
    <g>
      {[-1, 1].map((d) => (
        <path key={d} d={`M${C - 3} ${C + d * 50} L${C} ${C + d * 96} L${C + 3} ${C + d * 50} Z`} fill="#e9d5ff" opacity="0.7">
          {animate && <animate attributeName="opacity" values="0.35;0.9;0.35" dur="0.9s" repeatCount="indefinite" />}
        </path>
      ))}
    </g>
  );
}

const HEART = 'M0 1 h1 v-1 h2 v1 h1 v-1 h2 v1 h1 v3 h-1 v1 h-1 v1 h-1 v1 h-1 v1 h-1 v-1 h-1 v-1 h-1 v-1 h-1 v-1 h-1 Z';

/** Pixel: thanh máu 3 trái tim pixel dưới chân. */
function HpBar() {
  return (
    <g>
      {[0, 1, 2].map((i) => (
        <path key={i} d={HEART} transform={`translate(${34 + i * 14} 108) scale(1.3)`} fill="#ef4444" stroke="#7f1d1d" strokeWidth="0.4" />
      ))}
    </g>
  );
}

/** Pixel: vụ nổ khối pixel định kỳ (bung ra 8 hướng rồi rơi). */
function PixelBoom({ big, animate }: { big?: boolean; animate: boolean }) {
  if (!animate) return null;
  const n = big ? 16 : 10;
  const dur = big ? 2.6 : 3.2;
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        const d = (big ? 90 : 70) + (i % 3) * 8;
        const tx = Math.cos(a) * d;
        const ty = Math.sin(a) * d;
        const color = ['#fde68a', '#4ade80', '#38bdf8', '#f472b6'][i % 4];
        return (
          <rect key={i} x={C - 3} y={C - 3} width="6" height="6" fill={color} opacity="0">
            <animateTransform attributeName="transform" type="translate" values={`0 0; ${tx.toFixed(0)} ${ty.toFixed(0)}; ${tx.toFixed(0)} ${(ty + 24).toFixed(0)}`} keyTimes="0;0.35;1" dur={`${dur}s`} repeatCount="indefinite" />
            <animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;0.02;0.3;0.5;1" dur={`${dur}s`} repeatCount="indefinite" />
          </rect>
        );
      })}
    </g>
  );
}

/** Pixel: khối "?" trên đầu, định kỳ tung đồng xu. */
function QBlock({ animate }: { animate: boolean }) {
  return (
    <g>
      <rect x="96" y="-34" width="16" height="16" fill="#f59e0b" stroke="#78350f" strokeWidth="1.2" />
      <text x="104" y="-21.5" fontSize="12" fontWeight="900" textAnchor="middle" fill="#fff7ed" fontFamily="ui-monospace, monospace">
        ?
      </text>
      {animate && (
        <g opacity="0">
          <animateTransform attributeName="transform" type="translate" values="104 -34; 104 -50; 104 -34" keyTimes="0;0.3;1" dur="2.4s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;0.05;0.3;0.45;1" dur="2.4s" repeatCount="indefinite" />
          <ellipse rx="3.2" ry="4.4" fill="#fde047" stroke="#a16207" strokeWidth="0.8" />
        </g>
      )}
    </g>
  );
}

/** Pixel: chữ +1UP bay lên rồi mờ. */
function OneUp({ animate }: { animate: boolean }) {
  return (
    <g fontFamily="ui-monospace, Menlo, Consolas, monospace" fontWeight="900" fontSize="7" fill="#4ade80" stroke="#052e16" strokeWidth="0.5">
      <text x="-26" y={animate ? 0 : 30} opacity={animate ? 0 : 1}>
        +1UP
        {animate && <animateTransform attributeName="transform" type="translate" values="0 40; 0 0" dur="2s" repeatCount="indefinite" />}
        {animate && <animate attributeName="opacity" values="0;1;0" dur="2s" repeatCount="indefinite" />}
      </text>
    </g>
  );
}

/** Tu Tiên: hai dải lụa tiên uốn lượn hai bên. */
function Ribbons({ animate }: { animate: boolean }) {
  const d1 = `M30 96 C0 100 -20 70 -30 40 C-34 24 -24 10 -30 -6`;
  const d2 = `M30 96 C2 106 -24 78 -32 46 C-36 30 -22 14 -26 -2`;
  return (
    <g fill="none" stroke="#fbcfe8" strokeWidth="3.2" strokeLinecap="round" opacity="0.85">
      {[-1, 1].map((e) => (
        <path key={e} d={d1} transform={e > 0 ? `translate(${2 * C} 0) scale(-1 1)` : undefined}>
          {animate && <animate attributeName="d" values={`${d1};${d2};${d1}`} dur="3.4s" repeatCount="indefinite" />}
        </path>
      ))}
    </g>
  );
}

/** Tu Tiên: thái cực đồ lớn mờ xoay sau lưng. */
function Taiji({ animate }: { animate: boolean }) {
  const R = 70;
  return (
    <g opacity="0.35">
      {animate && <animateTransform attributeName="transform" type="rotate" from={`0 ${C} ${C}`} to={`360 ${C} ${C}`} dur="24s" repeatCount="indefinite" />}
      <circle cx={C} cy={C} r={R} fill="#f8fafc" />
      <path d={`M${C} ${C - R} A${R} ${R} 0 0 1 ${C} ${C + R} A${R / 2} ${R / 2} 0 0 1 ${C} ${C} A${R / 2} ${R / 2} 0 0 0 ${C} ${C - R} Z`} fill="#0f172a" />
      <circle cx={C} cy={C - R / 2} r="8" fill="#0f172a" />
      <circle cx={C} cy={C + R / 2} r="8" fill="#f8fafc" />
    </g>
  );
}

/** Đại Úy: hai đèn pha quét chéo sau lưng. */
function Searchlights({ animate }: { animate: boolean }) {
  return (
    <g fill="#fff7cc" opacity="0.28">
      {[-1, 1].map((e) => (
        <path key={e} d={`M${C + e * 30} 112 L${C + e * 30 - 14} -40 L${C + e * 30 + 14} -40 Z`}>
          {animate && <animateTransform attributeName="transform" type="rotate" values={`${e * -18} ${C + e * 30} 112; ${e * 18} ${C + e * 30} 112; ${e * -18} ${C + e * 30} 112`} dur="4s" repeatCount="indefinite" />}
        </path>
      ))}
    </g>
  );
}

/** Đại Úy: huân chương treo dưới dải băng. */
function Medals() {
  return (
    <g>
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <line x1={43 + i * 11} y1="89" x2={43 + i * 11} y2="95" stroke="#dc2626" strokeWidth="2" />
          <circle cx={43 + i * 11} cy="98" r="3.6" fill="#fbbf24" stroke="#92400e" strokeWidth="0.6" />
          <polygon points={star5(43 + i * 11, 98, 2.2)} fill="#fff7cc" />
        </g>
      ))}
    </g>
  );
}

/** Tương Lai: vòng dữ liệu nghiêng, gạch chạy theo vòng. */
function DataRings({ animate }: { animate: boolean }) {
  return (
    <g fill="none" stroke="#67e8f9">
      {[
        [-24, 78, 18, 6],
        [30, 70, 14, 8],
      ].map(([tilt, rx, ry, dur], i) => (
        <g key={i} transform={`rotate(${tilt} ${C} ${C})`}>
          <ellipse cx={C} cy={C} rx={rx} ry={ry} strokeOpacity="0.35" strokeWidth="0.6" />
          <ellipse cx={C} cy={C} rx={rx} ry={ry} strokeWidth="2" strokeDasharray="10 40">
            {animate && <animate attributeName="stroke-dashoffset" values="0;-100" dur={`${dur}s`} repeatCount="indefinite" />}
          </ellipse>
        </g>
      ))}
    </g>
  );
}

/** Tương Lai: hai bảng hologram có biểu đồ cột hai bên. */
function HoloPanels({ animate }: { animate: boolean }) {
  return (
    <g>
      {[-1, 1].map((e) => {
        const x = e < 0 ? -34 : 112;
        return (
          <g key={e} opacity="0.85">
            <rect x={x} y="20" width="26" height="22" rx="2" fill="#22d3ee" fillOpacity="0.08" stroke="#67e8f9" strokeWidth="0.8" transform={`skewY(${e * -8})`} />
            {[0, 1, 2, 3].map((k) => (
              <rect key={k} x={x + 4 + k * 5} y={36 - (k + 1) * 3} width="3" height={(k + 1) * 3} fill="#a5f3fc" transform={`skewY(${e * -8})`}>
                {animate && <animate attributeName="height" values={`${(k + 1) * 3};${(4 - k) * 3};${(k + 1) * 3}`} dur="2.4s" repeatCount="indefinite" />}
              </rect>
            ))}
          </g>
        );
      })}
    </g>
  );
}

/** Tương Lai: tia quét chạy dọc thân từ trên xuống. */
function VScan({ animate }: { animate: boolean }) {
  if (!animate) return null;
  return (
    <rect x="4" y="4" width="100" height="2.4" fill="#a5f3fc" opacity="0.8">
      <animate attributeName="y" values="4;104;4" dur="3s" repeatCount="indefinite" />
    </rect>
  );
}

/** Tương Lai: vỏ lưới ngoài xoay ngược. */
function Shell({ animate }: { animate: boolean }) {
  return (
    <g fill="none" stroke="#a78bfa" strokeOpacity="0.5" strokeWidth="0.8">
      {animate && <animateTransform attributeName="transform" type="rotate" from={`360 ${C} ${C}`} to={`0 ${C} ${C}`} dur="20s" repeatCount="indefinite" />}
      <circle cx={C} cy={C} r="62" strokeDasharray="6 4" />
      <ellipse cx={C} cy={C} rx="62" ry="20" />
      <ellipse cx={C} cy={C} rx="20" ry="62" />
    </g>
  );
}

/** Robot: lửa phản lực dưới chân. */
function Thrusters({ animate }: { animate: boolean }) {
  return (
    <g>
      {[-18, 18].map((dx) => (
        <g key={dx}>
          <rect x={C + dx - 6} y="96" width="12" height="6" rx="1.5" fill="#64748b" />
          <path d={`M${C + dx - 5} 102 L${C + dx} 122 L${C + dx + 5} 102 Z`} fill="#fb923c">
            {animate && <animate attributeName="d" values={`M${C + dx - 5} 102 L${C + dx} 122 L${C + dx + 5} 102 Z;M${C + dx - 5} 102 L${C + dx} 114 L${C + dx + 5} 102 Z;M${C + dx - 5} 102 L${C + dx} 122 L${C + dx + 5} 102 Z`} dur="0.25s" repeatCount="indefinite" />}
          </path>
          <path d={`M${C + dx - 2.5} 102 L${C + dx} 112 L${C + dx + 2.5} 102 Z`} fill="#fef3c7" />
        </g>
      ))}
    </g>
  );
}

/** Robot: khiên năng lượng lục giác bao quanh. */
function Shield({ animate }: { animate: boolean }) {
  return (
    <g fill="none" stroke="#60a5fa" strokeWidth="0.8">
      {animate && <animate attributeName="opacity" values="0.35;0.8;0.35" dur="2.2s" repeatCount="indefinite" />}
      <circle cx={C} cy={C} r="64" fill="#60a5fa" fillOpacity="0.06" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        const x = C + Math.cos(a) * 64;
        const y = C + Math.sin(a) * 64;
        return <path key={i} d={`M${x - 5} ${y} l2.5 -4.3 h5 l2.5 4.3 l-2.5 4.3 h-5 Z`} />;
      })}
    </g>
  );
}

/** Robot: hai kiếm ánh sáng bắt chéo sau lưng. */
function Sabers({ animate }: { animate: boolean }) {
  return (
    <g strokeLinecap="round">
      {[-35, 35].map((rot, i) => (
        <g key={rot} transform={`rotate(${rot} ${C} ${C})`}>
          <line x1={C} y1="-30" x2={C} y2="100" stroke={i ? '#f87171' : '#60a5fa'} strokeWidth="6" opacity="0.45">
            {animate && <animate attributeName="opacity" values="0.3;0.6;0.3" dur="0.6s" repeatCount="indefinite" />}
          </line>
          <line x1={C} y1="-30" x2={C} y2="100" stroke="#ffffff" strokeWidth="1.6" />
          <rect x={C - 3} y="100" width="6" height="14" rx="1.5" fill="#475569" />
        </g>
      ))}
    </g>
  );
}

/** Cyber Lv8: viền neon phát sáng quanh màn hình HUD chính + khung ngắm 4 góc (không che màn hình). */
function HudGlow({ animate }: { animate: boolean }) {
  const x = 10;
  const y = -34;
  const w = 88;
  const h = 27;
  const k = 5;
  return (
    <g fill="none" strokeLinecap="round">
      <rect x={x - 1.5} y={y - 1.5} width={w + 3} height={h + 3} rx="4" stroke="#ff2d55" strokeWidth="3" opacity="0.35">
        {animate && <animate attributeName="opacity" values="0.2;0.6;0.2" dur="1.8s" repeatCount="indefinite" />}
      </rect>
      <g stroke="#ffd0dc" strokeWidth="1.4">
        <path d={`M${x - 4} ${y - 4 + k} V${y - 4} H${x - 4 + k}`} />
        <path d={`M${x + w + 4 - k} ${y - 4} H${x + w + 4} V${y - 4 + k}`} />
        <path d={`M${x - 4} ${y + h + 4 - k} V${y + h + 4} H${x - 4 + k}`} />
        <path d={`M${x + w + 4 - k} ${y + h + 4} H${x + w + 4} V${y + h + 4 - k}`} />
      </g>
    </g>
  );
}

/** Hỏa: hỏa long — chuỗi cầu lửa nhỏ dần nối đuôi nhau, cuộn quanh thân. */
function Serpent({ animate }: { animate: boolean }) {
  const R = 66;
  const path = `M${C - R} ${C} A${R} ${R * 0.55} 0 1 1 ${C + R} ${C} A${R} ${R * 0.55} 0 1 1 ${C - R} ${C} Z`;
  const n = 11;
  const dur = 4.2;
  if (!animate) return null;
  return (
    <g transform={`rotate(-18 ${C} ${C})`}>
      {Array.from({ length: n }, (_, i) => {
        const r = 6 - i * 0.45;
        return (
          <g key={i}>
            <animateMotion dur={`${dur}s`} begin={`${-i * 0.07}s`} repeatCount="indefinite" path={path} />
            <circle r={r + 2.5} fill="#ff3d00" opacity={0.25} />
            <circle r={r} fill={i === 0 ? '#fff3b0' : i < 4 ? '#ffb03b' : '#ff7a1a'} opacity={1 - i * 0.06} />
            {i === 0 && <circle cx="2" cy="-1.5" r="1.2" fill="#7c2d12" />}
          </g>
        );
      })}
    </g>
  );
}

/** Thần Sét: mây giông trên đỉnh đầu, chớp sáng bên trong. */
function StormCloud({ animate }: { animate: boolean }) {
  const puffs: [number, number, number][] = [
    [34, -16, 10],
    [48, -22, 13],
    [64, -20, 12],
    [76, -14, 9],
    [56, -12, 11],
  ];
  return (
    <g>
      <g fill="#facc15" opacity="0">
        {animate && <animate attributeName="opacity" values="0;0;0.55;0;0.4;0;0" keyTimes="0;0.7;0.72;0.75;0.78;0.82;1" dur="3.4s" repeatCount="indefinite" />}
        {puffs.map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r * 0.7} />
        ))}
      </g>
      <g fill="#1e293b" stroke="#475569" strokeWidth="0.8" opacity="0.92">
        {puffs.map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} />
        ))}
      </g>
      <g fill="#facc15" opacity="0">
        {animate && <animate attributeName="opacity" values="0;0;0.5;0;0.35;0;0" keyTimes="0;0.7;0.72;0.75;0.78;0.82;1" dur="3.4s" repeatCount="indefinite" />}
        {puffs.map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y + 2} r={r * 0.45} />
        ))}
      </g>
    </g>
  );
}

/** Thần Sét: tia sét đánh xuống từ trên cao, chớp sáng chỗ chạm. */
function Strike({ x, delay, animate }: { x: number; delay: number; animate: boolean }) {
  if (!animate) return null;
  const bolt = `M${x} -38 L${x - 6} -18 L${x + 2} -18 L${x - 5} 0 L${x + 3} 0 L${x - 2} 16`;
  const kt = '0;0.62;0.64;0.7;0.72;0.78;1';
  return (
    <g opacity="0">
      <animate attributeName="opacity" values="0;0;1;0.2;1;0;0" keyTimes={kt} dur="3.4s" begin={`${delay}s`} calcMode="discrete" repeatCount="indefinite" />
      <path d={bolt} fill="none" stroke="#fde047" strokeWidth="5" strokeOpacity="0.45" strokeLinejoin="round" />
      <path d={bolt} fill="none" stroke="#fffbe6" strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx={x - 2} cy="16" r="9" fill="#fde047" opacity="0.5" />
    </g>
  );
}

// ---------------------------------------------------------------- Ghép

/** Hiệu ứng vẽ phía sau thân (bị thân che). */
const BACK = new Set(['rays', 'gear', 'bigflake', 'wings', 'lens', 'coderain', 'ribbons', 'taiji', 'searchlights', 'thrusters', 'sabers']);

export function LevelFx({
  specs,
  part,
  animate,
  bare,
}: {
  specs: LevelFxSpec[];
  part: 'back' | 'front';
  animate: boolean;
  bare?: boolean;
}) {
  const list = specs.filter((f) => (part === 'back' ? BACK.has(f.kind) : !BACK.has(f.kind)));
  if (part === 'front' && bare) return null;
  return (
    <g>
      {list.map((f, i) => {
        switch (f.kind) {
          case 'rim':
            return <Rim key={i} style={f.style} color={f.color} />;
          case 'orbiters':
            return <Orbiters key={i} shape={f.shape} count={f.count} color={f.color} radius={f.radius} animate={animate} seed={i} />;
          case 'ripple':
            return <Ripple key={i} color={f.color} inward={f.inward} animate={animate} />;
          case 'sparkles':
            return <Sparkles key={i} shape={f.shape} color={f.color} animate={animate} />;
          case 'minieyes':
            return (
              <g key={i}>
                <MiniEye x={-14} y={22} color={f.color} animate={animate} delay={0} />
                <MiniEye x={122} y={22} color={f.color} animate={animate} delay={1.5} />
              </g>
            );
          case 'rays':
            return <Rays key={i} style={f.style} color={f.color} animate={animate} />;
          case 'halo':
            return <Halo key={i} color={f.color} style={f.style} animate={animate} />;
          case 'particles':
            return <Particles key={i} dir={f.dir} color={f.color} square={f.square} animate={animate} />;
          case 'arcs':
            return <Arcs key={i} color={f.color} animate={animate} />;
          case 'scan':
            return <Scan key={i} color={f.color} wide={f.wide} animate={animate} />;
          case 'circuit':
            return <Circuit key={i} color={f.color} animate={animate} />;
          case 'icicles':
            return <Icicles key={i} />;
          case 'bigflake':
            return <BigFlake key={i} animate={animate} />;
          case 'gear':
            return <Gear key={i} big={f.big} animate={animate} />;
          case 'wings':
            return <Wings key={i} color={f.color} style={f.style} animate={animate} />;
          case 'greatsword':
            return <GreatSword key={i} animate={animate} />;
          case 'serpent':
            return <Serpent key={i} animate={animate} />;
          case 'stormcloud':
            return <StormCloud key={i} animate={animate} />;
          case 'strike':
            return <Strike key={i} x={f.x} delay={f.delay} animate={animate} />;
          case 'laurel':
            return <Laurel key={i} color={f.color} />;
          case 'lens':
            return <Lens key={i} color={f.color} animate={animate} />;
          case 'comet':
            return <Comet key={i} animate={animate} />;
          case 'coderain':
            return <CodeRain key={i} animate={animate} />;
          case 'jets':
            return <Jets key={i} animate={animate} />;
          case 'hp':
            return <HpBar key={i} />;
          case 'pixelboom':
            return <PixelBoom key={i} big={f.big} animate={animate} />;
          case 'qblock':
            return <QBlock key={i} animate={animate} />;
          case 'oneup':
            return <OneUp key={i} animate={animate} />;
          case 'ribbons':
            return <Ribbons key={i} animate={animate} />;
          case 'taiji':
            return <Taiji key={i} animate={animate} />;
          case 'searchlights':
            return <Searchlights key={i} animate={animate} />;
          case 'medals':
            return <Medals key={i} />;
          case 'datarings':
            return <DataRings key={i} animate={animate} />;
          case 'holopanels':
            return <HoloPanels key={i} animate={animate} />;
          case 'vscan':
            return <VScan key={i} animate={animate} />;
          case 'shell':
            return <Shell key={i} animate={animate} />;
          case 'thrusters':
            return <Thrusters key={i} animate={animate} />;
          case 'shield':
            return <Shield key={i} animate={animate} />;
          case 'sabers':
            return <Sabers key={i} animate={animate} />;
          case 'hudglow':
            return <HudGlow key={i} animate={animate} />;
          default:
            return null;
        }
      })}
    </g>
  );
}
