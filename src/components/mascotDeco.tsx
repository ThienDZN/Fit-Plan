import type { ReactNode } from 'react';

/**
 * Hiệu ứng trang trí riêng của từng skin Nhãn Thần (vẽ trong SVG của
 * MascotForm, toạ độ quanh tâm C = 54). Chuyển động dùng SMIL (animateMotion,
 * animateTransform, animate) nên không tốn React render, chỉ chạy khi `animate`.
 */
const C = 54;

// ---------------------------------------------------------------------------
// Quỹ đạo kiểu hành tinh: vật thể chạy trên elip nghiêng; nửa sau quỹ đạo
// vẽ phía sau thân (bị che), nửa trước vẽ đè lên — trông như quay quanh thật.
// ---------------------------------------------------------------------------

type OrbitObj = 'sword' | 'mercury' | 'earth' | 'mars' | 'saturn' | 'jupiter' | 'neptune';

interface Orbit {
  rx: number;
  ry: number;
  tilt: number;
  dur: number;
  /** Vị trí xuất phát trên quỹ đạo (0–1). */
  phase: number;
  obj: OrbitObj;
}

export type OrbitKind = 'galaxy';

const ORBITS: Record<OrbitKind, Orbit[]> = {
  galaxy: [
    { rx: 62, ry: 13, tilt: -14, dur: 3.4, phase: 0.1, obj: 'mercury' },
    { rx: 71, ry: 17, tilt: -14, dur: 5.6, phase: 0.55, obj: 'earth' },
    { rx: 79, ry: 20, tilt: -14, dur: 7.8, phase: 0.3, obj: 'mars' },
    { rx: 88, ry: 24, tilt: -14, dur: 11, phase: 0.82, obj: 'saturn' },
    { rx: 56, ry: 10, tilt: -14, dur: 2.6, phase: 0.7, obj: 'neptune' },
    { rx: 84, ry: 30, tilt: -14, dur: 13, phase: 0.05, obj: 'jupiter' },
  ],
};

/** Elip đi từ trái → dưới (phía trước) → phải → trên (phía sau). */
const orbitPath = (rx: number, ry: number) =>
  `M${C - rx} ${C} A${rx} ${ry} 0 1 0 ${C + rx} ${C} A${rx} ${ry} 0 1 0 ${C - rx} ${C} Z`;

function OrbitObject({ obj, tilt, uid }: { obj: OrbitObj; tilt: number; uid: (n: string) => string }) {
  const url = (n: string) => `url(#${uid(n)})`;
  if (obj === 'sword') {
    // Phi kiếm nằm ngang, mũi hướng theo chiều bay (+x), có vệt kiếm khí phía sau.
    return (
      <g>
        <path d="M-34 0 L-12 0" stroke="#5eead4" strokeOpacity="0.5" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M-8 -2.2 L16 -1.6 L23 0 L16 1.6 L-8 2.2 Z" fill="#e6fffb" stroke="#5eead4" strokeWidth="0.7" />
        <line x1="-6" y1="0" x2="18" y2="0" stroke="#99f6e4" strokeWidth="0.6" />
        <rect x="-10.5" y="-5" width="3" height="10" rx="1" fill="#fcd34d" />
        <rect x="-19" y="-1.4" width="8.5" height="2.8" rx="1" fill="#134e4a" />
        <path d="M-19 0 q-4 3 -6 8" fill="none" stroke="#f87171" strokeWidth="1.1" />
      </g>
    );
  }
  // Hành tinh: giữ đứng thẳng (xoay ngược góc nghiêng của quỹ đạo).
  const body: Record<Exclude<OrbitObj, 'sword'>, ReactNode> = {
    mercury: <circle r="3.2" fill={url('p-merc')} />,
    earth: (
      <g>
        <circle r="5.4" fill={url('p-earth')} />
        <g clipPath={url('p-earth-clip')}>
          <ellipse cx="-1.5" cy="-1" rx="2.4" ry="1.6" fill="#22c55e" opacity="0.9" />
          <ellipse cx="2.2" cy="2" rx="1.6" ry="1.1" fill="#16a34a" opacity="0.9" />
          <path d="M-5 -2.6 q3 -1.4 6 0" fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="0.8" />
        </g>
        <circle r="5.4" fill={url('p-shade')} />
      </g>
    ),
    jupiter: (
      <g>
        <circle r="7" fill="#d9a066" />
        <g clipPath={url('p-jup-clip')}>
          <rect x="-8" y="-3.5" width="16" height="1.6" fill="#a0522d" opacity="0.8" />
          <rect x="-8" y="0.5" width="16" height="2" fill="#f5deb3" opacity="0.8" />
          <rect x="-8" y="3.6" width="16" height="1.2" fill="#a0522d" opacity="0.7" />
          <ellipse cx="2.5" cy="2" rx="1.6" ry="1" fill="#b4492b" />
        </g>
        <circle r="7" fill={url('p-shade')} />
      </g>
    ),
    neptune: (
      <g>
        <circle r="3.6" fill="#3b82f6" />
        <circle r="3.6" fill={url('p-shade')} />
      </g>
    ),
    mars: (
      <g>
        <circle r="4.4" fill={url('p-mars')} />
        <circle r="4.4" fill={url('p-shade')} />
      </g>
    ),
    saturn: (
      <g transform="rotate(-18)">
        <ellipse rx="11.5" ry="3.2" fill="none" stroke="#e9d8a6" strokeOpacity="0.55" strokeWidth="2.2" />
        <circle r="6.2" fill={url('p-sat')} />
        <circle r="6.2" fill={url('p-shade')} />
        <path d="M-11.5 0 A11.5 3.2 0 0 0 11.5 0" fill="none" stroke="#f5e6bd" strokeWidth="1.6" />
      </g>
    ),
  };
  return <g transform={`rotate(${-tilt})`}>{body[obj]}</g>;
}

/** Định nghĩa gradient + vùng cắt dùng chung cho mọi quỹ đạo (đặt một lần ở lớp sau). */
function OrbitDefs({ uid }: { uid: (n: string) => string }) {
  return (
    <defs>
      <clipPath id={uid('ob-back')}>
        <rect x="-300" y="-300" width="700" height={300 + C} />
      </clipPath>
      <clipPath id={uid('ob-front')}>
        <rect x="-300" y={C} width="700" height="400" />
      </clipPath>
      <clipPath id={uid('p-jup-clip')}>
        <circle r="7" />
      </clipPath>
      <clipPath id={uid('p-earth-clip')}>
        <circle r="5.4" />
      </clipPath>
      <radialGradient id={uid('p-merc')} cx="35%" cy="35%" r="70%">
        <stop offset="0" stopColor="#f1f5f9" />
        <stop offset="1" stopColor="#475569" />
      </radialGradient>
      <radialGradient id={uid('p-earth')} cx="35%" cy="35%" r="70%">
        <stop offset="0" stopColor="#7dd3fc" />
        <stop offset="1" stopColor="#1d4ed8" />
      </radialGradient>
      <radialGradient id={uid('p-mars')} cx="35%" cy="35%" r="70%">
        <stop offset="0" stopColor="#fdba74" />
        <stop offset="0.6" stopColor="#dc5a28" />
        <stop offset="1" stopColor="#7c2d12" />
      </radialGradient>
      <radialGradient id={uid('p-sat')} cx="35%" cy="35%" r="70%">
        <stop offset="0" stopColor="#fef3c7" />
        <stop offset="0.6" stopColor="#d6b77a" />
        <stop offset="1" stopColor="#8a6a3a" />
      </radialGradient>
      {/* Bóng tối phía không có nắng cho khối cầu. */}
      <radialGradient id={uid('p-shade')} cx="30%" cy="30%" r="80%">
        <stop offset="0.55" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.6" />
      </radialGradient>
    </defs>
  );
}

export function OrbitLayer({
  kind,
  part,
  animate,
  bare,
  uid,
  count,
}: {
  kind: OrbitKind;
  part: 'back' | 'front';
  animate: boolean;
  /** Không vẽ vật thể (chỉ vẽ đường quỹ đạo) — dùng cho các lớp phụ khi xem 360°. */
  bare?: boolean;
  uid: (n: string) => string;
  /** Số vật thể đang có (tăng theo cấp tiến hóa). */
  count?: number;
}) {
  const clip = `url(#${uid(part === 'back' ? 'ob-back' : 'ob-front')})`;
  const line = kind === 'galaxy' ? '#c7d2fe' : '#5eead4';
  return (
    <g>
      {part === 'back' && <OrbitDefs uid={uid} />}
      {ORBITS[kind].slice(0, count ?? ORBITS[kind].length).map((o, i) => {
        const d = orbitPath(o.rx, o.ry);
        const a = 2 * Math.PI * o.phase;
        const x = C - o.rx * Math.cos(a);
        const y = C + o.ry * Math.sin(a);
        return (
          <g key={i} transform={`rotate(${o.tilt} ${C} ${C})`}>
            <g clipPath={clip}>
              <ellipse
                cx={C}
                cy={C}
                rx={o.rx}
                ry={o.ry}
                fill="none"
                stroke={line}
                strokeOpacity={part === 'back' ? 0.18 : 0.34}
                strokeWidth="0.8"
              />
              {!bare &&
                (animate ? (
                  <g>
                    <animateMotion
                      dur={`${o.dur}s`}
                      begin={`${-o.phase * o.dur}s`}
                      repeatCount="indefinite"
                      path={d}
                      rotate={o.obj === 'sword' ? 'auto' : '0'}
                    />
                    <OrbitObject obj={o.obj} tilt={o.obj === 'sword' ? 0 : o.tilt} uid={uid} />
                  </g>
                ) : (
                  <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
                    <OrbitObject obj={o.obj} tilt={o.obj === 'sword' ? 0 : o.tilt} uid={uid} />
                  </g>
                ))}
            </g>
          </g>
        );
      })}
    </g>
  );
}

// ---------------------------------------------------------------------------
// Thiên Hà Nhãn: thân là một thiên hà xoắn ốc đầy sao.
// ---------------------------------------------------------------------------

const STARS: [number, number, number][] = [
  [20, 30, 0.9],
  [86, 26, 1.1],
  [30, 82, 0.8],
  [80, 84, 1],
  [14, 56, 0.7],
  [96, 60, 0.8],
  [44, 16, 0.7],
  [66, 96, 0.9],
  [24, 44, 0.6],
  [88, 44, 0.6],
];

export function GalaxyCore({ animate, uid }: { animate: boolean; uid: (n: string) => string }) {
  return (
    <g>
      <defs>
        <linearGradient id={uid('arm')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f0abfc" stopOpacity="0" />
          <stop offset="0.5" stopColor="#a78bfa" stopOpacity="0.85" />
          <stop offset="1" stopColor="#60a5fa" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g fill="none" stroke={`url(#${uid('arm')})`} strokeWidth="5" strokeLinecap="round">
        {animate && (
          <animateTransform
            attributeName="transform"
            type="rotate"
            from={`0 ${C} ${C}`}
            to={`360 ${C} ${C}`}
            dur="40s"
            repeatCount="indefinite"
          />
        )}
        <path d={`M${C} ${C} C${C + 18} ${C - 6} ${C + 36} ${C + 12} ${C + 30} ${C + 34}`} />
        <path d={`M${C} ${C} C${C - 18} ${C + 6} ${C - 36} ${C - 12} ${C - 30} ${C - 34}`} />
        <path d={`M${C} ${C} C${C + 6} ${C + 22} ${C - 14} ${C + 40} ${C - 34} ${C + 30}`} strokeWidth="3" />
        <path d={`M${C} ${C} C${C - 6} ${C - 22} ${C + 14} ${C - 40} ${C + 34} ${C - 30}`} strokeWidth="3" />
      </g>
      <g fill="#fff">
        {STARS.map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} className="mf-star" style={{ animationDelay: `${i * 0.37}s` }} />
        ))}
      </g>
    </g>
  );
}

// ---------------------------------------------------------------------------
// Cyber Nhãn: màn hình HUD gõ code hacker, rồi bùng nổ ERROR, lặp mỗi 4 giây.
// ---------------------------------------------------------------------------

/** Các bộ lệnh xoay vòng trên cùng một màn hình HUD, mỗi bộ 4 giây. */
const SCREENS: { lines: string[]; verdict: string; color: string }[] = [
  { lines: ['> inject --payload eye.bin', '> bypass firewall ... ok', '$ sudo ./awaken --force'], verdict: 'ERROR', color: '#ff2d55' },
  { lines: ['$ nmap -sV gym.server', '> port 443 open (https)', '$ ssh root@gym.server'], verdict: 'ACCESS DENIED', color: '#ff2d55' },
  { lines: ['$ cat /calo/hom_nay.log', '> deficit: -450 kcal', '$ chmod +x ./kyluat.sh'], verdict: 'ROOT GRANTED', color: '#5ef2a8' },
  { lines: ['> decrypt toeic_vocab.db', '> 99% ... 99% ... 99%', '$ kill -9 lazy.exe'], verdict: 'FATAL ERROR', color: '#ff2d55' },
];
const SLOT = 4;
const TOTAL = SLOT * SCREENS.length;

/**
 * Đổi mốc thời gian trong một khung 4 giây của màn `i` sang mốc trên cả
 * vòng lặp (16 giây). Ngoài khung của nó thì giữ giá trị đầu.
 */
function inSlot(i: number, events: [number, string][], rest?: string): { values: string; keyTimes: string } {
  const q = 1 / SCREENS.length;
  const w0 = i * q;
  const pts: [number, string][] = [];
  if (w0 > 0) pts.push([0, rest ?? events[0][1]]);
  for (const [t, v] of events) pts.push([w0 + t * q, v]);
  if (w0 + q < 0.9999) pts.push([1, rest ?? events[events.length - 1][1]]);
  return { values: pts.map((p) => p[1]).join(';'), keyTimes: pts.map((p) => p[0].toFixed(4)).join(';') };
}

export function CyberHack({ animate, bare, uid }: { animate: boolean; bare?: boolean; uid: (n: string) => string }) {
  if (bare) return null;
  const anim = (i: number, attr: string, events: [number, string][], discrete = false, rest?: string) => {
    const { values, keyTimes } = inSlot(i, events, rest);
    return (
      <animate
        attributeName={attr}
        values={values}
        keyTimes={keyTimes}
        dur={`${TOTAL}s`}
        calcMode={discrete ? 'discrete' : 'linear'}
        repeatCount="indefinite"
      />
    );
  };
  const shown = animate ? SCREENS : SCREENS.slice(0, 1);
  return (
    <g fontFamily="ui-monospace, Menlo, Consolas, monospace">
      <defs>
        {shown.map((sc, i) =>
          sc.lines.map((_, l) => {
            const st = 0.05 + l * 0.17;
            const en = st + 0.15;
            return (
              <clipPath key={`${i}-${l}`} id={uid(`cy${i}-${l}`)}>
                <rect x="13" y={-31 + l * 7} height="7" width={animate ? 0 : 90}>
                  {animate &&
                    anim(i, 'width', [
                      [0, '0'],
                      [st, '0'],
                      [en, '90'],
                      [0.92, '90'],
                      [1, '0'],
                    ])}
                </rect>
              </clipPath>
            );
          }),
        )}
      </defs>
      {/* Một màn hình HUD duy nhất trên đỉnh đầu. */}
      <rect x="10" y="-34" width="88" height="27" rx="3" fill="#12030a" fillOpacity="0.92" stroke="#ff2d55" strokeWidth="1.2" />
      {shown.map((sc, i) => (
        <g key={i} opacity={animate && i > 0 ? 0 : 1}>
          {animate &&
            anim(
              i,
              'opacity',
              [
                [0, '1'],
                [1, '0'],
              ],
              true,
              '0',
            )}
          {sc.lines.map((line, l) => (
            <text key={l} x="14" y={-26 + l * 7} fontSize="5.2" fill="#ff8fa3" clipPath={`url(#${uid(`cy${i}-${l}`)})`}>
              {line}
            </text>
          ))}
          {animate && (
            <g>
              {/* Kết quả: màn chớp, chữ kết quả giật, vòng lan quanh thân. */}
              <rect x="10" y="-34" width="88" height="27" rx="3" fill={sc.color} opacity="0">
                {anim(i, 'opacity', [
                  [0, '0'],
                  [0.62, '0'],
                  [0.64, '0.6'],
                  [0.68, '0.1'],
                  [0.72, '0.45'],
                  [0.8, '0'],
                  [1, '0'],
                ])}
              </rect>
              <text x={C} y="-15" fontSize={sc.verdict.length > 6 ? 8 : 12} fontWeight="900" textAnchor="middle" fill="#fff" stroke={sc.color} strokeWidth="0.7" opacity="0">
                {sc.verdict}
                {anim(i, 'opacity', [
                  [0, '0'],
                  [0.62, '0'],
                  [0.64, '1'],
                  [0.67, '0'],
                  [0.7, '1'],
                  [0.86, '1'],
                  [0.88, '0'],
                  [1, '0'],
                ])}
              </text>
              <circle cx={C} cy={C} r="52" fill="none" stroke={sc.color} strokeWidth="3" opacity="0">
                {anim(i, 'r', [
                  [0, '52'],
                  [0.62, '52'],
                  [0.82, '86'],
                  [1, '86'],
                ])}
                {anim(i, 'opacity', [
                  [0, '0'],
                  [0.619, '0'],
                  [0.62, '1'],
                  [0.82, '0'],
                  [1, '0'],
                ])}
              </circle>
            </g>
          )}
        </g>
      ))}
    </g>
  );
}

// ---------------------------------------------------------------------------
// Băng Nhãn: tuyết rơi lất phất + vệt sáng băng quét qua thân.
// ---------------------------------------------------------------------------

const FLAKES: [number, number, number, number][] = [
  // x, kích thước, thời gian rơi, lệch pha
  [-14, 4, 5.2, 0],
  [8, 3, 4.4, 1.6],
  [30, 3.5, 6, 3.1],
  [78, 3, 4.8, 0.8],
  [100, 4, 5.6, 2.4],
  [122, 3, 4.2, 3.8],
  [56, 2.6, 6.4, 4.6],
];

function Flake({ size }: { size: number }) {
  const s = size;
  return (
    <g stroke="#e6fbff" strokeWidth="0.9" strokeLinecap="round">
      <line x1={-s} y1="0" x2={s} y2="0" />
      <line x1={-s / 2} y1={-s * 0.87} x2={s / 2} y2={s * 0.87} />
      <line x1={-s / 2} y1={s * 0.87} x2={s / 2} y2={-s * 0.87} />
    </g>
  );
}

export function FrostFx({ animate, bare, uid }: { animate: boolean; bare?: boolean; uid: (n: string) => string }) {
  return (
    <g>
      <defs>
        <clipPath id={uid('frost-body')}>
          <circle cx={C} cy={C} r="51" />
        </clipPath>
        <linearGradient id={uid('frost-sheen')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* Vệt sáng băng quét chéo qua thân. */}
      <g clipPath={`url(#${uid('frost-body')})`}>
        <rect x="-20" y="-20" width="22" height="160" fill={`url(#${uid('frost-sheen')})`} transform={`rotate(25 ${C} ${C})`} opacity={animate ? 1 : 0}>
          {animate && (
            <animateTransform attributeName="transform" type="translate" values="-60 0; 150 0; 150 0" keyTimes="0;0.5;1" dur="3.6s" repeatCount="indefinite" additive="sum" />
          )}
        </rect>
      </g>
      {!bare &&
        FLAKES.map(([x, size, dur, off], i) =>
          animate ? (
            <g key={i} opacity="0">
              <animateTransform attributeName="transform" type="translate" values={`${x} -34; ${x + 8} 50; ${x - 4} 134`} dur={`${dur}s`} begin={`${-off}s`} repeatCount="indefinite" />
              <animate attributeName="opacity" values="0;0.95;0.95;0" keyTimes="0;0.15;0.75;1" dur={`${dur}s`} begin={`${-off}s`} repeatCount="indefinite" />
              <Flake size={size} />
            </g>
          ) : (
            <g key={i} transform={`translate(${x} ${[-20, 120, 4, -26, 112, 30, 128][i]})`} opacity="0.8">
              <Flake size={size} />
            </g>
          ),
        )}
    </g>
  );
}

// ---------------------------------------------------------------------------
// Hỏa Nhãn: vầng nhật hoa cháy âm ỉ + vết nứt dung nham + tàn lửa bay lên.
// ---------------------------------------------------------------------------

export function EmberCorona({ animate, uid }: { animate: boolean; uid: (n: string) => string }) {
  return (
    <g>
      <defs>
        <radialGradient id={uid('corona')} cx="50%" cy="50%" r="50%">
          <stop offset="0.7" stopColor="#ff7a1a" stopOpacity="0" />
          <stop offset="0.8" stopColor="#ff9a3c" stopOpacity="0.75" />
          <stop offset="0.88" stopColor="#ff3d00" stopOpacity="0.35" />
          <stop offset="1" stopColor="#ff3d00" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx={C} cy={C} r="70" fill={`url(#${uid('corona')})`}>
        {animate && <animate attributeName="opacity" values="0.65;1;0.65" dur="2.6s" repeatCount="indefinite" />}
      </circle>
    </g>
  );
}

const VEINS = [
  `M8 40 L20 44 L26 38 L34 46`,
  `M100 34 L88 40 L84 34 L76 42`,
  `M14 82 L26 76 L30 84 L40 78`,
  `M96 80 L86 74 L80 82 L72 76`,
  `M54 4 L52 12 L58 18 L54 26`,
];

export function LavaVeins({ animate }: { animate: boolean }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <g stroke="#ff3d00" strokeOpacity="0.35" strokeWidth="4">
        {VEINS.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
      <g stroke="#ffb03b" strokeWidth="1.5">
        {animate && <animate attributeName="stroke-opacity" values="0.55;1;0.55" dur="1.9s" repeatCount="indefinite" />}
        {VEINS.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
    </g>
  );
}

const EMBERS: [number, number, number, number][] = [
  [18, 1.6, 3.2, 0],
  [40, 1.2, 4, 1.1],
  [62, 1.8, 3.6, 2.2],
  [84, 1.3, 4.4, 0.6],
  [30, 1, 3.8, 2.8],
  [74, 1.1, 3, 1.7],
];

export function Embers({ animate, bare }: { animate: boolean; bare?: boolean }) {
  if (bare || !animate) return null;
  return (
    <g fill="#ffd36b">
      {EMBERS.map(([x, r, dur, off], i) => (
        <circle key={i} r={r} opacity="0">
          <animateTransform attributeName="transform" type="translate" values={`${x} 104; ${x + 6} 40; ${x - 4} -30`} dur={`${dur}s`} begin={`${-off}s`} repeatCount="indefinite" />
          <animate attributeName="opacity" values="0;1;0.8;0" keyTimes="0;0.2;0.6;1" dur={`${dur}s`} begin={`${-off}s`} repeatCount="indefinite" />
        </circle>
      ))}
    </g>
  );
}

// ---------------------------------------------------------------------------
// Nhãn Thần Robot: đầu kim loại, tai ăng-ten, lưới miệng, ống kính khẩu độ.
// ---------------------------------------------------------------------------

export function RobotParts({ part, animate }: { part: 'back' | 'front'; animate: boolean }) {
  if (part === 'back') {
    return (
      <g>
        {[-1, 1].map((e) => (
          <g key={e} transform={e > 0 ? `translate(${2 * C} 0) scale(-1 1)` : undefined}>
            <rect x="-12" y="34" width="16" height="40" rx="5" fill="#475569" stroke="#cbd5e1" strokeWidth="1.4" />
            {[42, 50, 58, 66].map((y) => (
              <line key={y} x1="-9" y1={y} x2="1" y2={y} stroke="#94a3b8" strokeWidth="1.2" />
            ))}
            <circle cx="-4" cy="30" r="2.6" fill="#38bdf8" className="mf-blink" />
          </g>
        ))}
        <line x1={C} y1="6" x2={C} y2="-20" stroke="#94a3b8" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx={C} cy="-24" r="5" fill="#ef4444" stroke="#fecaca" strokeWidth="1" className="mf-blink" />
      </g>
    );
  }
  return (
    <g>
      {[
        [14, 16],
        [94, 16],
        [14, 92],
        [94, 92],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="2.6" fill="#cbd5e1" stroke="#475569" strokeWidth="0.8" />
      ))}
      <path d="M26 28 L82 28" stroke="#94a3b8" strokeWidth="2.4" strokeLinecap="round" />
      {Array.from({ length: 7 }, (_, i) => (
        <rect key={i} x={31 + i * 7} y="83" width="4" height="12" rx="1.5" fill="#0b1220" stroke="#64748b" strokeWidth="0.8" />
      ))}
      <circle cx="22" cy="78" r="2.4" fill="#38bdf8" opacity={animate ? undefined : 0.8}>
        {animate && <animate attributeName="opacity" values="0.3;1;0.3" dur="1.4s" repeatCount="indefinite" />}
      </circle>
      <circle cx="86" cy="78" r="2.4" fill="#38bdf8" opacity={animate ? undefined : 0.8}>
        {animate && <animate attributeName="opacity" values="1;0.3;1" dur="1.4s" repeatCount="indefinite" />}
      </circle>
    </g>
  );
}

/** Lá khẩu độ ống kính (thay cho đồng tử khe dọc), xoay chậm khi sống. */
export function Aperture({ animate }: { animate: boolean }) {
  return (
    <g>
      {animate && (
        <animateTransform attributeName="transform" type="rotate" from={`0 ${C} ${C}`} to={`360 ${C} ${C}`} dur="9s" repeatCount="indefinite" />
      )}
      {Array.from({ length: 6 }, (_, i) => (
        <polygon
          key={i}
          points={`${C + 5},${C - 4} ${C + 18},${C - 13} ${C + 19},${C + 4} ${C + 6},${C + 3}`}
          fill="#0f172a"
          fillOpacity="0.88"
          stroke="#38bdf8"
          strokeOpacity="0.5"
          strokeWidth="0.6"
          transform={`rotate(${i * 60} ${C} ${C})`}
        />
      ))}
      <circle cx={C} cy={C} r="3" fill="#e0f2fe" />
    </g>
  );
}
