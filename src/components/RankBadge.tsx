import { useId, type CSSProperties, type ReactElement } from 'react';
import { RANK_PALETTES } from './rankPalette';

/** Nhịp lắp ráp: lõi hiện lúc t0, mỗi nhóm gai khớp sau mỗi `step` giây. */
export interface AssembleTiming {
  t0: number;
  step: number;
  groups: number;
}

interface Props {
  rank: number;
  size?: number;
  dim?: boolean;
  className?: string;
  /** Bật hiệu ứng lắp ráp: gai pha lê bay từ ngoài vào khớp quanh viên ngọc. */
  assemble?: AssembleTiming | boolean;
}

/*
 * Huy hiệu rank "đại dương vũ trụ": viên ngọc bát giác ở giữa, gai pha lê toả ra
 * (mỗi gai hai mặt sáng/tối như tinh thể), hào quang hai màu phía sau, tia lấp lánh.
 *  0 Plankton   ngôi sao 4 cánh nhỏ
 *  1 Jellyfish  chuông sứa + 9 xúc tu pha lê rủ xuống
 *  2 Silverfin  8 gai dài/ngắn xen kẽ
 *  3 Turtle     mai lục giác + 8 gai to
 *  4 Manta      đôi cánh dài ngang + đuôi + quỹ đạo
 *  5 Shark      12 gai sắc + vòng
 *  6 Sea Dragon 16 gai nhiều tầng
 *  7 Leviathan  sao 8 cánh lớn, khung sao, lõi hố đen có vành
 */

const C = 128;
const rad = (d: number) => (d * Math.PI) / 180;
const pt = (a: number, r: number) => [C + Math.cos(rad(a)) * r, C + Math.sin(rad(a)) * r] as const;
const xy = ([x, y]: readonly [number, number]) => `${x.toFixed(1)} ${y.toFixed(1)}`;

/** Gai: [góc°, chiều dài, nửa bề rộng gốc]. */
type Spike = [number, number, number];

function poly(n: number, r: number, rot: number) {
  return Array.from({ length: n }, (_, i) => pt(rot + (360 / n) * i, r));
}

function sparkle(cx: number, cy: number, r: number) {
  const k = r * 0.22;
  return `M${cx} ${cy - r}L${cx + k} ${cy - k}L${cx + r} ${cy}L${cx + k} ${cy + k}L${cx} ${cy + r}L${cx - k} ${cy + k}L${cx - r} ${cy}L${cx - k} ${cy - k}Z`;
}

const ring = (n: number, len: number, w: number, from = -90): Spike[] =>
  Array.from({ length: n }, (_, i) => [from + (360 / n) * i, len, w]);

interface Design {
  spikes: Spike[];
  gem: number; // bán kính viên ngọc
  extra?: 'dome' | 'shell' | 'orbit' | 'halo' | 'frame';
  sparkles: [number, number, number][];
}

const DESIGNS: Design[] = [
  // 0 Plankton
  {
    spikes: [[-90, 64, 9], [90, 60, 9], [0, 46, 8], [180, 46, 8], [-45, 30, 5], [45, 30, 5], [135, 30, 5], [-135, 30, 5]],
    gem: 22,
    sparkles: [[94, 96, 6], [168, 160, 4]],
  },
  // 1 Jellyfish
  {
    spikes: [50, 60, 70, 80, 90, 100, 110, 120, 130].map((a, i) => [a, [74, 84, 94, 100, 104, 100, 94, 84, 74][i], 4.5] as Spike),
    gem: 24,
    extra: 'dome',
    sparkles: [[90, 84, 6], [172, 96, 4]],
  },
  // 2 Silverfin
  {
    spikes: [...ring(8, 0, 0).map(([a], i) => [a, i % 2 ? 60 : 92, i % 2 ? 9 : 12] as Spike), ...ring(8, 44, 5, -67.5)],
    gem: 26,
    sparkles: [[86, 88, 6], [176, 150, 4]],
  },
  // 3 Turtle
  {
    spikes: [...ring(4, 96, 15), ...ring(4, 70, 11, -45)],
    gem: 27,
    extra: 'shell',
    sparkles: [[84, 92, 6], [174, 166, 5]],
  },
  // 4 Manta
  {
    spikes: [[0, 116, 13], [180, 116, 13], [-90, 74, 11], [90, 106, 7], [-28, 74, 9], [-152, 74, 9], [28, 58, 7], [152, 58, 7]],
    gem: 27,
    extra: 'orbit',
    sparkles: [[90, 96, 6], [168, 92, 5], [150, 176, 4]],
  },
  // 5 Shark
  {
    spikes: ring(12, 0, 0).map(([a], i) => [a, [100, 70, 86][i % 3], i % 3 === 0 ? 12 : 9] as Spike),
    gem: 28,
    extra: 'halo',
    sparkles: [[88, 86, 6], [176, 172, 5]],
  },
  // 6 Sea Dragon
  {
    spikes: [...ring(4, 112, 13), ...ring(4, 94, 11, -45), ...ring(8, 66, 7, -67.5)],
    gem: 29,
    sparkles: [[84, 84, 7], [176, 98, 5], [96, 176, 4]],
  },
  // 7 Leviathan
  {
    spikes: [[-90, 122, 14], [90, 116, 12], [0, 116, 14], [180, 116, 14], ...ring(4, 84, 10, -45), ...ring(8, 58, 6, -67.5)],
    gem: 30,
    extra: 'frame',
    sparkles: [[86, 82, 7], [178, 110, 5], [104, 184, 4]],
  },
];

export default function RankBadge({ rank, size = 96, dim = false, className, assemble }: Props) {
  const uid = useId();
  const r = Math.max(0, Math.min(7, rank));
  const p = RANK_PALETTES[r];
  const d = DESIGNS[r];
  const id = (s: string) => `${uid}-${s}`;
  const url = (s: string) => `url(#${id(s)})`;

  const timing: AssembleTiming | null =
    assemble === true ? { t0: 0.2, step: 0.08, groups: 8 } : assemble ? assemble : null;
  const lock = timing ? timing.t0 + (timing.groups - 1) * timing.step + 0.2 : 0;

  /** Thuộc tính lắp ráp cho một bộ phận: bay từ hướng `angle` vào, khớp ở nhóm `group`. */
  const part = (angle: number, group: number, dist = 150): { className?: string; style?: CSSProperties } => {
    if (!timing) return {};
    const g = group % timing.groups;
    return {
      className: 'rb-part',
      style: {
        '--ax': `${(Math.cos(rad(angle)) * dist).toFixed(1)}px`,
        '--ay': `${(Math.sin(rad(angle)) * dist).toFixed(1)}px`,
        '--ar': `${(g % 2 ? 1 : -1) * (60 + g * 15)}deg`,
        animationDelay: `${(timing.t0 + g * timing.step - 0.42).toFixed(2)}s`,
      } as CSSProperties,
    };
  };
  const after = (extra = 0): CSSProperties | undefined =>
    timing ? ({ animationDelay: `${(lock + extra).toFixed(2)}s` } as CSSProperties) : undefined;

  // Sắp xếp gai theo góc để các nhóm khớp lần lượt vòng quanh huy hiệu.
  const spikes = [...d.spikes].map((s, i) => ({ s, i })).sort((a, b) => ((a.s[0] + 450) % 360) - ((b.s[0] + 450) % 360));

  const spikeEl = ({ s: [a, len, w] }: { s: Spike }, order: number): ReactElement => {
    const r0 = d.gem * 0.78;
    const B = pt(a, r0);
    const L = pt(a - (w / r0) * 57.3, r0);
    const R = pt(a + (w / r0) * 57.3, r0);
    const T = pt(a, len);
    const pr = part(a, Math.floor((order * (timing?.groups ?? 8)) / spikes.length));
    return (
      <g key={order} className={pr.className} style={pr.style}>
        <path d={`M${xy(B)}L${xy(L)}L${xy(T)}Z`} fill={url('lit')} />
        <path d={`M${xy(B)}L${xy(T)}L${xy(R)}Z`} fill={url('shade')} />
        <path d={`M${xy(L)}L${xy(T)}L${xy(R)}`} fill="none" stroke={p.light} strokeOpacity="0.7" strokeWidth="1" strokeLinejoin="round" />
      </g>
    );
  };

  const outer = poly(8, d.gem, -112.5);
  const inner = poly(8, d.gem * 0.6, -112.5);

  const extra = () => {
    switch (d.extra) {
      case 'dome': {
        // Chuông sứa: nửa bát giác lớn phía trên viên ngọc.
        const dome = poly(16, 50, -180).slice(0, 9);
        return (
          <g className={timing ? 'rb-late' : undefined} style={after(-0.25)}>
            <path d={`M${dome.map(xy).join('L')}Z`} fill={url('shade')} stroke={p.light} strokeOpacity="0.75" strokeWidth="1.2" />
            <path d={`M${dome.slice(1, 8).map((q) => `${xy(q)}L${C} ${C}`).join('M')}`} stroke={p.light} strokeOpacity="0.35" strokeWidth="0.8" />
          </g>
        );
      }
      case 'shell': {
        const hex = poly(6, 46, -90);
        return (
          <path
            className={timing ? 'rb-late' : undefined}
            style={after(-0.25)}
            d={`M${hex.map(xy).join('L')}Z`}
            fill={url('shade')}
            stroke={p.light}
            strokeOpacity="0.7"
            strokeWidth="1.4"
          />
        );
      }
      case 'orbit':
        return (
          <ellipse className={timing ? 'rb-late' : 'rb-orbit'} style={after()} cx={C} cy={C} rx="74" ry="22" fill="none" stroke={p.light} strokeOpacity="0.55" strokeWidth="1.2" transform={`rotate(-12 ${C} ${C})`} />
        );
      case 'halo':
        return <circle className={timing ? 'rb-late' : undefined} style={after()} cx={C} cy={C} r="54" fill="none" stroke={p.light} strokeOpacity="0.45" strokeWidth="1.2" strokeDasharray="3 5" />;
      case 'frame': {
        const tips = [-90, -45, 0, 45, 90, 135, 180, -135].map((a, i) => pt(a, i % 2 ? 84 : [122, 116, 116, 116][i / 2]));
        return <path className={timing ? 'rb-late' : undefined} style={after()} d={`M${tips.map(xy).join('L')}Z`} fill="none" stroke={p.light} strokeOpacity="0.5" strokeWidth="1" />;
      }
      default:
        return null;
    }
  };

  const gemPart = timing ? { className: 'rb-gem', style: { animationDelay: `${Math.max(0, timing.t0 - 0.35).toFixed(2)}s` } as CSSProperties } : {};

  return (
    <svg
      viewBox="0 0 256 256"
      width={size}
      height={size}
      aria-hidden="true"
      className={`rank-badge rb rb-${r}${dim ? ' rb-dim' : ''}${timing ? ' rb-assemble' : ''}${className ? ` ${className}` : ''}`}
      style={{ '--rb-lock': `${lock}s` } as CSSProperties}
    >
      <defs>
        <radialGradient id={id('aura')}>
          <stop offset="0" stopColor={p.glow} stopOpacity="0.55" />
          <stop offset="1" stopColor={p.glow} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('aura2')}>
          <stop offset="0" stopColor={p.aura} stopOpacity="0.45" />
          <stop offset="1" stopColor={p.aura} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('lit')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={p.light} />
          <stop offset="1" stopColor={p.main} />
        </linearGradient>
        <linearGradient id={id('shade')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={p.main} />
          <stop offset="1" stopColor={p.dark} />
        </linearGradient>
        <radialGradient id={id('gem')} cx="0.4" cy="0.35" r="0.75">
          <stop offset="0" stopColor={p.light} />
          <stop offset="0.6" stopColor={p.main} />
          <stop offset="1" stopColor={p.dark} />
        </radialGradient>
        <radialGradient id={id('core')}>
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.45" stopColor={p.core} />
          <stop offset="1" stopColor={p.core} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Hào quang hai màu. */}
      <g className={timing ? 'rb-late' : 'rb-aura'} style={after(-0.1)}>
        <ellipse cx={C} cy={C} rx="118" ry="100" fill={url('aura')} />
        <ellipse cx={C + 26} cy={C + 30} rx="80" ry="60" fill={url('aura2')} />
      </g>

      {extra()}

      {spikes.map(spikeEl)}

      {/* Viên ngọc bát giác: mặt ngoài tối, mặt trong sáng, gân nối, lõi phát sáng. */}
      <g {...gemPart}>
        <path d={`M${outer.map(xy).join('L')}Z`} fill={url('shade')} stroke={p.light} strokeOpacity="0.8" strokeWidth="1.3" />
        <path d={`M${inner.map(xy).join('L')}Z`} fill={url('gem')} />
        <path d={outer.map((q, i) => `M${xy(q)}L${xy(inner[i])}`).join('')} stroke={p.light} strokeOpacity="0.45" strokeWidth="0.8" />
        {r === 7 ? (
          // Lõi hố đen có vành.
          <g>
            <circle cx={C} cy={C} r={d.gem * 0.48} fill="#020608" stroke={p.light} strokeWidth="1.2" />
            <ellipse cx={C} cy={C} rx={d.gem * 0.95} ry={d.gem * 0.22} fill="none" stroke="#ffffff" strokeOpacity="0.85" strokeWidth="1.6" transform={`rotate(-14 ${C} ${C})`} />
          </g>
        ) : (
          <circle className="rb-core" cx={C} cy={C} r={d.gem * 0.5} fill={url('core')} />
        )}
      </g>

      {/* Tia lấp lánh. */}
      <g fill="#ffffff" className={timing ? 'rb-late' : undefined} style={after(0.15)}>
        {d.sparkles.map(([x, y, s], i) => (
          <path key={i} className="rb-spark" d={sparkle(x, y, s)} style={{ animationDelay: `${i * 0.7}s` }} />
        ))}
      </g>

      {/* Chớp sáng khi khớp xong. */}
      {timing && <circle className="rb-flash" cx={C} cy={C} r="40" fill="#ffffff" style={after()} />}
    </svg>
  );
}
