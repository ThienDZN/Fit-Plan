/**
 * Ngoại hình riêng của các skin được làm lại từ đầu (thân + chi tiết nền),
 * vẽ trong SVG của MascotForm (tâm C = 54, thân bán kính ~52).
 *  part 'back'  : sau thân · 'body': thay thân tròn mặc định · 'front': trước mắt.
 * Chuyển động bằng SMIL, chỉ chạy khi `animate`.
 */
const C = 54;



interface ArtProps {
  deco: string;
  /** 'bodyfx': lớp trang trí trên nền thân, dưới con mắt. */
  part: 'back' | 'body' | 'bodyfx' | 'front';
  stage: number;
  /** Số vật thể tăng theo cấp (phi kiếm / terminal / vật chất bị hút). */
  more: number;
  animate: boolean;
  bare?: boolean;
  hollow?: boolean;
  small?: boolean;
  uid: (n: string) => string;
}

export function SkinArt(p: ArtProps) {
  switch (p.deco) {
    case 'cyber':
      return <CyberArt {...p} />;
    case 'void':
      return <VoidArt {...p} />;
    case 'pixel':
      return <PixelArt {...p} />;
    case 'holo':
      return <HoloArt {...p} />;
    case 'robot':
      return <RobotArt {...p} />;
    case 'thunder':
      return <ThunderArt {...p} />;
    default:
      return null;
  }
}

// ============================================================= Cyber (hacker)

/** Vị trí (góc trái trên) có thể xuất hiện của màn hình phụ quanh thân. */
const SPOTS: [number, number][] = [
  [-35, 2],
  [97, 86],
  [-34, 46],
  [97, 2],
  [-35, 86],
  [98, 46],
];

/** Bộ lệnh của từng màn hình phụ (mỗi vòng một bộ). */
const SIDE_SETS: string[][][] = [
  [
    ['$ nmap -sV 10.0.0.7', '22/tcp open ssh'],
    ['$ hydra -l admin', '[ssh] pwd found'],
    ['> python3 x.py', 'uid=0(root)'],
  ],
  [
    ['$ sqlmap -u gym.vn', 'injectable: id'],
    ['> nc -lvp 4444', 'conn from .23'],
    ['$ cat /etc/shadow', 'root:$6$x9...'],
  ],
];

/** Hai màn phụ chạy cùng nhịp (không so le). */
const SIDE_DUR = 5;
const CYCLES = 12;

/**
 * Chuỗi vị trí ngẫu nhiên cho 12 vòng, tạo một lần khi tải app: mỗi vòng hai
 * màn đứng ở hai chỗ khác nhau, và không đứng lại đúng chỗ vòng trước.
 */
const SEQ: [number, number][] = (() => {
  const out: [number, number][] = [];
  let prev: [number, number] = [-1, -1];
  for (let c = 0; c < CYCLES; c++) {
    const pool = SPOTS.map((_, i) => i).filter((i) => i !== prev[0] && i !== prev[1]);
    const a = pool[Math.floor(Math.random() * pool.length)];
    const rest = pool.filter((i) => i !== a);
    const b = rest[Math.floor(Math.random() * rest.length)];
    prev = [a, b];
    out.push(prev);
  }
  return out;
})();

const W = 46;
const H = 18;

/** Mốc trong một vòng của màn phụ: hiện → gõ → EXPLOIT OK → nổ nhiễu → biến mất. */
const T_SHOW = 0.04;
const T_OK = 0.58;
const T_BOOM = 0.7;
const T_GONE = 0.82;

function SideTerminal({ idx, uid }: { idx: number; uid: (n: string) => string }) {
  const dur = SIDE_DUR;
  const total = dur * CYCLES;
  const begin = '0s';
  const order = SEQ.map((pair) => pair[idx]);
  const sets = SIDE_SETS[idx];
  // Vị trí đổi theo từng vòng (rời rạc) — xuất hiện ngẫu nhiên ở chỗ khác.
  const posValues = order.map((k) => `${SPOTS[k][0]} ${SPOTS[k][1]}`).join(';');
  const posTimes = order.map((_, i) => (i / CYCLES).toFixed(4)).join(';');
  const setTimes = posTimes;
  return (
    <g fontFamily="ui-monospace, Menlo, Consolas, monospace" fontSize="3.9">
      <animateTransform attributeName="transform" type="translate" values={posValues} keyTimes={posTimes} calcMode="discrete" dur={`${total}s`} begin={begin} repeatCount="indefinite" />
      <defs>
        {[0, 1].map((l) => {
          const s0 = T_SHOW + 0.06 + l * 0.22;
          const e0 = s0 + 0.2;
          return (
            <clipPath key={l} id={uid(`side${idx}-${l}`)}>
              <rect x="2" y={2.4 + l * 5.4} height="5.4" width="0">
                <animate attributeName="width" values={`0;0;${W};${W};0`} keyTimes={`0;${s0.toFixed(2)};${e0.toFixed(2)};${T_GONE};1`} dur={`${dur}s`} begin={begin} repeatCount="indefinite" />
              </rect>
            </clipPath>
          );
        })}
      </defs>
      {/* Cả màn: hiện lên, nổ nhiễu thì giật tách màu, rồi tắt. */}
      <g opacity="0">
        <animate attributeName="opacity" values="0;1;1;0.6;1;0;0" keyTimes={`0;${T_SHOW};${T_BOOM};${T_BOOM + 0.03};${T_BOOM + 0.06};${T_GONE};1`} dur={`${dur}s`} begin={begin} repeatCount="indefinite" />
        <animateTransform attributeName="transform" type="translate" values="0 0;0 0;-2 1;3 -1;-1 2;0 0;0 0" keyTimes={`0;${T_BOOM};${T_BOOM + 0.02};${T_BOOM + 0.04};${T_BOOM + 0.07};${T_GONE};1`} calcMode="discrete" dur={`${dur}s`} begin={begin} repeatCount="indefinite" />
        {/* Bóng tách màu đỏ/xanh lúc nổ nhiễu. */}
        <rect x="-1.5" y="0" width={W} height={H} rx="2" fill="none" stroke="#22d3ee" strokeWidth="0.8" opacity="0">
          <animate attributeName="opacity" values="0;0;0.9;0;0" keyTimes={`0;${T_BOOM};${T_BOOM + 0.02};${T_GONE};1`} dur={`${dur}s`} begin={begin} repeatCount="indefinite" />
        </rect>
        <rect x="0" y="0" width={W} height={H} rx="2" fill="#020403" fillOpacity="0.92" stroke="#ff2d55" strokeWidth="0.8" />
        <rect x="0" y="0" width={W} height="2.2" rx="1" fill="#ff2d55" opacity="0.8" />
        {/* Bộ lệnh đổi theo từng vòng. */}
        {order.map((_, k) => {
          const lines = sets[k % sets.length];
          const vis = order.map((__, i) => (i === k ? '1' : '0')).join(';');
          return (
            <g key={k} opacity={k === 0 ? 1 : 0}>
              <animate attributeName="opacity" values={vis} keyTimes={setTimes} calcMode="discrete" dur={`${total}s`} begin={begin} repeatCount="indefinite" />
              {lines.map((line, l) => (
                <text key={l} x="2" y={6.4 + l * 5.4} fill="#39ff88" clipPath={`url(#${uid(`side${idx}-${l}`)})`}>
                  {line}
                </text>
              ))}
            </g>
          );
        })}
        <text x={W / 2} y="16.4" fontSize="3.6" fontWeight="900" textAnchor="middle" fill="#39ff88" opacity="0">
          EXPLOIT OK
          <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes={`0;${T_OK};${T_OK + 0.01};${T_BOOM};${T_BOOM + 0.01};1`} dur={`${dur}s`} begin={begin} repeatCount="indefinite" />
        </text>
        {/* Sọc nhiễu lúc nổ. */}
        {[
          [2, 3, 30, '#ff2d55'],
          [10, 8, 36, '#ffffff'],
          [-4, 12, 26, '#22d3ee'],
          [14, 15, 22, '#ff2d55'],
        ].map(([x, y, w, c], i) => (
          <rect key={i} x={x as number} y={y as number} width={w as number} height="1.6" fill={c as string} opacity="0">
            <animate attributeName="opacity" values="0;0;1;0;1;0;0" keyTimes={`0;${T_BOOM};${(T_BOOM + 0.01 + i * 0.005).toFixed(3)};${T_BOOM + 0.04};${T_BOOM + 0.06};${T_GONE};1`} calcMode="discrete" dur={`${dur}s`} begin={begin} repeatCount="indefinite" />
          </rect>
        ))}
      </g>
    </g>
  );
}

/** Mưa code đỏ phía sau: rõ dần theo cấp. */
function CodeRain({ stage, animate }: { stage: number; animate: boolean }) {
  // Lv4 trở lên: mưa dày gấp đôi.
  const cols = stage >= 3 ? [-30, -23, -16, -9, -2, 5, 12, 19, 89, 96, 103, 110, 117, 124, 131, 138] : [-26, -12, 2, 16, 92, 106, 120, 134];
  const glyphs = ['01', 'f3', '7a', '0x', 'c4', '9e', '1b', 'd0'];
  const opacity = Math.min(0.9, 0.38 + stage * 0.075);
  return (
    <g fontFamily="ui-monospace, Menlo, Consolas, monospace" fontSize="6" fontWeight="700" fill="#ff4d6d" opacity={opacity}>
      {cols.map((x, i) => (
        <g key={x}>
          {animate && <animateTransform attributeName="transform" type="translate" values="0 -40; 0 150" dur={`${2.6 + (i % 3) * 0.6}s`} begin={`${-i * 0.4}s`} repeatCount="indefinite" />}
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

function CyberArt({ part, stage, more, animate, bare, small, uid }: ArtProps) {
  if (bare || small) return null;
  if (part === 'back') return <CodeRain stage={stage} animate={animate} />;
  if (part !== 'front' || !animate) return null;
  return (
    <g>
      {[0, 1].slice(0, more).map((i) => (
        <SideTerminal key={i} idx={i} uid={uid} />
      ))}
    </g>
  );
}

// ============================================================= Hư Không (lỗ đen)

/** Vật chất xoáy vào tâm trên mặt phẳng đĩa bồi tụ (nghiêng, dẹt). */
function VoidArt({ part, more, animate, bare }: ArtProps) {
  if (part === 'back') {
    // Vòng photon sáng quanh chân trời sự kiện.
    return (
      <g fill="none">
        <circle cx={C} cy={C} r="55" stroke="#f5d0fe" strokeOpacity="0.35" strokeWidth="5" />
        <circle cx={C} cy={C} r="55" stroke="#ffffff" strokeWidth="0.9">
          {animate && <animate attributeName="stroke-opacity" values="0.5;1;0.5" dur="2s" repeatCount="indefinite" />}
        </circle>
      </g>
    );
  }
  if (part !== 'front' || bare || !animate) return null;
  const n = 5 + more * 4;
  return (
    <g transform={`rotate(-16 ${C} ${C}) translate(0 ${C * 0.62}) scale(1 0.38)`}>
      {Array.from({ length: n }, (_, i) => {
        const dur = 2.6 + (i % 4) * 0.5;
        const off = (i / n) * dur;
        return (
          <g key={i}>
            <animateTransform attributeName="transform" type="rotate" from={`${i * 47} ${C} ${C}`} to={`${i * 47 + 540} ${C} ${C}`} dur={`${dur}s`} begin={`${-off}s`} repeatCount="indefinite" />
            <ellipse cy={C} rx="3.4" ry="1.2" fill={i % 3 ? '#f5d0fe' : '#ffffff'} opacity="0">
              <animate attributeName="cx" values={`${C + 88};${C + 4}`} dur={`${dur}s`} begin={`${-off}s`} repeatCount="indefinite" />
              <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.15;0.85;1" dur={`${dur}s`} begin={`${-off}s`} repeatCount="indefinite" />
            </ellipse>
          </g>
        );
      })}
    </g>
  );
}

// ============================================================= Khối Pixel (game)

function PixelArt({ part, stage, animate, bare, small }: ArtProps) {
  if (part !== 'front' || bare || small) return null;
  // Điểm số tăng theo cấp — chi tiết "game".
  return (
    <g fontFamily="ui-monospace, Menlo, Consolas, monospace" fontWeight="900">
      <text x="-30" y="-28" fontSize="6" fill="#fde68a">
        SCORE {String((stage + 1) * 1200).padStart(6, '0')}
      </text>
      <text x="104" y="-28" fontSize="6" fill="#86efac">
        LV{stage + 1}
      </text>
      {animate && (
        <text x="104" y="-20" fontSize="4.5" fill="#f0fdf4">
          PRESS START
          <animate attributeName="opacity" values="1;0;1" dur="1.2s" calcMode="discrete" repeatCount="indefinite" />
        </text>
      )}
    </g>
  );
}

// ============================================================= Nhãn Tương Lai (hologram)

function HoloArt({ part, animate, hollow }: ArtProps) {
  if (part === 'back') {
    // Máy chiếu dưới chân + chùm sáng chiếu lên.
    return (
      <g>
        <path d={`M${C - 16} 112 L${C - 52} 30 L${C + 52} 30 L${C + 16} 112 Z`} fill="#22d3ee" opacity="0.08" />
        <path d={`M${C - 20} 112 L${C + 20} 112 L${C + 14} 122 L${C - 14} 122 Z`} fill="#0e7490" stroke="#67e8f9" strokeWidth="1" />
        <ellipse cx={C} cy="112" rx="20" ry="3" fill="#a5f3fc">
          {animate && <animate attributeName="opacity" values="0.5;1;0.5" dur="1.6s" repeatCount="indefinite" />}
        </ellipse>
      </g>
    );
  }
  if (part === 'body') {
    // Quả cầu lưới hologram trong suốt; kinh tuyến co giãn tạo cảm giác tự xoay.
    return (
      <g fill="none" stroke="#67e8f9">
        <circle cx={C} cy={C} r="50" fill={hollow ? 'none' : '#22d3ee'} fillOpacity="0.07" strokeWidth="1.4" />
        {[12, 28, 42].map((ry) => (
          <ellipse key={ry} cx={C} cy={C} rx="50" ry={ry} strokeOpacity="0.45" strokeWidth="0.7" />
        ))}
        {[0, 1, 2].map((k) => (
          <ellipse key={k} cx={C} cy={C} rx={[44, 28, 10][k]} ry="50" strokeOpacity="0.45" strokeWidth="0.7">
            {animate && <animate attributeName="rx" values="50;0;50" dur="6s" begin={`${-k * 2}s`} repeatCount="indefinite" />}
          </ellipse>
        ))}
        <g stroke="#a5f3fc" strokeOpacity="0.12" strokeWidth="0.6">
          {Array.from({ length: 12 }, (_, i) => (
            <line key={i} x1="8" y1={10 + i * 8} x2="100" y2={10 + i * 8} />
          ))}
        </g>
        {animate && (
          <circle cx={C} cy={C} r="50" fill="#ffffff" stroke="none" opacity="0">
            <animate attributeName="opacity" values="0;0;0.12;0;0.08;0" keyTimes="0;0.9;0.92;0.94;0.96;1" dur="5s" repeatCount="indefinite" />
          </circle>
        )}
      </g>
    );
  }
  return null;
}

// ============================================================= Robot (đầu chrome)

const EQ = [0, 1, 2, 3, 4, 5, 6];

function RobotArt({ part, animate, hollow, uid }: ArtProps) {
  const url = (n: string) => `url(#${uid(n)})`;
  if (part === 'back') {
    // Tai đĩa loa hai bên, vòng đèn xoay + ăng-ten quả cầu.
    return (
      <g>
        {[-2, 110].map((x, i) => (
          <g key={x}>
            <circle cx={x} cy={C} r="15" fill="#475569" stroke="#cbd5e1" strokeWidth="1.6" />
            <circle cx={x} cy={C} r="9" fill="#0f172a" />
            <g>
              {animate && (
                <animateTransform attributeName="transform" type="rotate" from={`0 ${x} ${C}`} to={`${i ? -360 : 360} ${x} ${C}`} dur="4s" repeatCount="indefinite" />
              )}
              <circle cx={x} cy={C} r="7" fill="none" stroke="#22d3ee" strokeWidth="2" strokeDasharray="5 4" />
            </g>
            <circle cx={x} cy={C} r="2.4" fill="#fb923c" />
          </g>
        ))}
        <line x1={C} y1="4" x2={C} y2="-18" stroke="#94a3b8" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx={C} cy="-23" r="6" fill="#fb923c" stroke="#fed7aa" strokeWidth="1">
          {animate && <animate attributeName="r" values="5;6.5;5" dur="1.6s" repeatCount="indefinite" />}
        </circle>
        <circle cx={C - 1.8} cy="-25" r="1.6" fill="#fff7ed" />
      </g>
    );
  }
  if (part === 'body') {
    return (
      <g>
        <defs>
          <radialGradient id={uid('chrome')} cx="35%" cy="28%" r="80%">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.35" stopColor="#cbd5e1" />
            <stop offset="0.75" stopColor="#64748b" />
            <stop offset="1" stopColor="#1e293b" />
          </radialGradient>
        </defs>
        {/* Đầu tròn chrome bạc. */}
        <circle cx={C} cy={C} r="51" fill={hollow ? 'none' : url('chrome')} stroke="#e2e8f0" strokeWidth="1.6" />
        {/* Đường ghép giáp + hàng đinh tán. */}
        <g fill="none" stroke="#334155" strokeOpacity="0.55" strokeWidth="0.9">
          <path d={`M${C - 50} ${C - 6} Q${C} ${C - 16} ${C + 50} ${C - 6}`} />
          <line x1={C} y1="4" x2={C} y2="30" />
        </g>
        <g fill="#94a3b8">
          {[-30, -20, -10, 10, 20, 30].map((dx) => (
            <circle key={dx} cx={C + dx} cy={C - 10 - Math.abs(dx) * 0.03} r="1.4" />
          ))}
        </g>
        {/* 3 đèn trán. */}
        {['#22d3ee', '#fb923c', '#22d3ee'].map((c, i) => (
          <circle key={i} cx={C - 8 + i * 8} cy="18" r="2.2" fill={c}>
            {animate && <animate attributeName="opacity" values="1;0.3;1" dur={`${1 + i * 0.3}s`} repeatCount="indefinite" />}
          </circle>
        ))}
        {/* Kính visor ôm quanh mắt. */}
        <ellipse cx={C} cy={C} rx="45" ry="19" fill="#020617" fillOpacity={hollow ? 0.5 : 0.95} stroke="#22d3ee" strokeWidth="1.4" />
      </g>
    );
  }
  if (part !== 'front') return null;
  // Trước: miệng là cột sóng âm LED nhảy theo nhịp, như đang nói.
  return (
    <g>
      <rect x={C - 22} y="80" width="44" height="15" rx="5" fill="#0f172a" stroke="#94a3b8" strokeWidth="1" />
      {EQ.map((i) => {
        const x = C - 18 + i * 6;
        const h = [4, 8, 11, 7, 10, 6, 3][i];
        return (
          <rect key={i} x={x} y={94 - h - 1.5} width="3.6" height={h} rx="1" fill={i === 3 ? '#fb923c' : '#22d3ee'}>
            {animate && <animate attributeName="height" values={`${h};${12 - h / 2};${h}`} dur={`${0.5 + (i % 3) * 0.15}s`} repeatCount="indefinite" />}
            {animate && <animate attributeName="y" values={`${94 - h - 1.5};${94 - (12 - h / 2) - 1.5};${94 - h - 1.5}`} dur={`${0.5 + (i % 3) * 0.15}s`} repeatCount="indefinite" />}
          </rect>
        );
      })}
    </g>
  );
}

// ============================================================= Thần Sét Nhãn

/** Một tia điện zigzag giữa hai điểm, lệch ngẫu nhiên theo `seed`. */
function zap(x1: number, y1: number, x2: number, y2: number, seed: number, steps = 5): string {
  const pts: string[] = [`${x1} ${y1}`];
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const nx = -(y2 - y1);
    const ny = x2 - x1;
    const len = Math.hypot(nx, ny) || 1;
    const off = (((seed * 9301 + i * 49297) % 233280) / 233280 - 0.5) * 9;
    pts.push(`${(x1 + (x2 - x1) * t + (nx / len) * off).toFixed(1)} ${(y1 + (y2 - y1) * t + (ny / len) * off).toFixed(1)}`);
  }
  pts.push(`${x2} ${y2}`);
  return `M${pts.join(' L')}`;
}

/** Góc (độ) các trống sấm trên vòng hoop, theo thứ tự xuất hiện khi lên cấp. */
const DRUM_ANGLES = [-125, -55, -90, -160, -20];
const HOOP = 68;

/**
 * Hoa văn tam tomoe: 3 dấu phẩy xoáy quanh tâm. Mỗi dấu phẩy = đầu tròn +
 * đuôi chạy theo cung tròn quanh tâm 80°, nhọn dần (không chạm dấu bên cạnh).
 */
function Tomoe({ r }: { r: number }) {
  const rho = r * 0.46; // bán kính cung đuôi
  const h = r * 0.22; // bán kính đầu
  const steps = 10;
  const outer: string[] = [];
  const inner: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const th = ((-90 + t * 80) * Math.PI) / 180;
    const w = h * (1 - t);
    outer.push(`${((rho + w) * Math.cos(th)).toFixed(2)} ${((rho + w) * Math.sin(th)).toFixed(2)}`);
    inner.push(`${((rho - w) * Math.cos(th)).toFixed(2)} ${((rho - w) * Math.sin(th)).toFixed(2)}`);
  }
  const tail = `M${outer.join(' L')} L${inner.reverse().join(' L')} Z`;
  return (
    <g fill="#1c1917">
      {[0, 120, 240].map((rot) => (
        <g key={rot} transform={`rotate(${rot})`}>
          <circle cx="0" cy={-rho} r={h} />
          <path d={tail} />
        </g>
      ))}
    </g>
  );
}

/** Một trống sấm: mặt kem, viền gỗ đinh tán, tam tomoe tự xoay; được "đánh" theo lượt. */
function Drum({ x, y, beat, spin, animate }: { x: number; y: number; beat: number; spin: number; animate: boolean }) {
  const R = 12.5;
  const dur = 3;
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
      <g>
        {animate && (
          <animateTransform attributeName="transform" type="scale" values="1;1;1.18;1;1" keyTimes="0;0.6;0.66;0.76;1" dur={`${dur}s`} begin={`${beat}s`} repeatCount="indefinite" />
        )}
        <circle r={R + 4} fill="#fde047" opacity="0">
          {animate && <animate attributeName="opacity" values="0;0;0.75;0;0" keyTimes="0;0.6;0.64;0.8;1" dur={`${dur}s`} begin={`${beat}s`} repeatCount="indefinite" />}
        </circle>
        <circle r={R} fill="#fef3c7" stroke="#57361a" strokeWidth="2.6" />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <circle key={a} cx={Math.cos((a * Math.PI) / 180) * (R + 0.2)} cy={Math.sin((a * Math.PI) / 180) * (R + 0.2)} r="0.8" fill="#d6b77a" />
        ))}
        {/* Tam tomoe tự xoay tròn liên tục tại chỗ (mỗi trống một tốc độ). */}
        <g>
          {animate && (
            <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur={`${spin}s`} repeatCount="indefinite" />
          )}
          <Tomoe r={R * 0.9} />
        </g>
      </g>
    </g>
  );
}

function drumPos(i: number): [number, number] {
  const a = (DRUM_ANGLES[i] * Math.PI) / 180;
  return [C + Math.cos(a) * HOOP, C + Math.sin(a) * HOOP];
}

/** Một tia điện zigzag ngắn giữa hai điểm (dùng cho sét nối trống). */
function bolt(x1: number, y1: number, x2: number, y2: number, seed: number) {
  return zap(x1, y1, x2, y2, seed, 6);
}

/**
 * Thần Sét Nhãn (cảm hứng thần sấm Raijin): vòng hoop sau lưng gắn trống
 * sấm tam tomoe (2 → 5 trống theo cấp), sét nối giữa các trống, gậy vàng có
 * điện chạy dọc, và cột sét khổng lồ ở cấp cuối. Trước thân: tia điện quanh viền.
 */
function ThunderArt({ part, stage, more, animate, bare, small, uid }: ArtProps) {
  const drums = Math.min(DRUM_ANGLES.length, 2 + more);
  if (part === 'back') {
    return (
      <g>
        {/* Lv8: cột sét khổng lồ sau lưng. */}
        {stage >= 7 && !bare && (
          <g>
            <rect x={C - 20} y="-40" width="40" height="190" fill="#bae6fd" opacity="0.35">
              {animate && <animate attributeName="opacity" values="0.25;0.55;0.3;0.6;0.25" dur="1.6s" repeatCount="indefinite" />}
            </rect>
            <rect x={C - 9} y="-40" width="18" height="190" fill="#f0f9ff" opacity="0.7">
              {animate && <animate attributeName="opacity" values="0.5;0.9;0.6;1;0.5" dur="1.6s" repeatCount="indefinite" />}
            </rect>
            {animate &&
              [-26, 30, -32, 24].map((dx, i) => (
                <path key={i} d={`M${C + dx} 120 l4 -3 l3 4 l-4 3 Z`} fill="#e2e8f0" opacity="0">
                  <animateTransform attributeName="transform" type="translate" values="0 0; 0 -140" dur={`${1.8 + i * 0.3}s`} begin={`${-i * 0.5}s`} repeatCount="indefinite" />
                  <animate attributeName="opacity" values="0;1;0" dur={`${1.8 + i * 0.3}s`} begin={`${-i * 0.5}s`} repeatCount="indefinite" />
                </path>
              ))}
          </g>
        )}
        {/* Lv5: gậy vàng đặt chéo sau lưng, điện chạy dọc. */}
        {stage >= 4 && (
          <g>
            <line x1="-26" y1="118" x2="132" y2="-18" stroke="#a16207" strokeWidth="5" strokeLinecap="round" />
            <line x1="-26" y1="118" x2="132" y2="-18" stroke="#fde047" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="132" cy="-18" r="4" fill="#facc15" stroke="#fffbe6" strokeWidth="0.8" />
            {animate && !bare && (
              <path d={zap(-20, 113, 126, -13, 3, 10)} fill="none" stroke="#e0f2fe" strokeWidth="1.2">
                <animate attributeName="d" values={`${zap(-20, 113, 126, -13, 3, 10)};${zap(-20, 113, 126, -13, 8, 10)};${zap(-20, 113, 126, -13, 13, 10)}`} dur="0.5s" calcMode="discrete" repeatCount="indefinite" />
              </path>
            )}
          </g>
        )}
        {/* Vòng hoop + trống sấm. */}
        <circle cx={C} cy={C} r={HOOP} fill="none" stroke="#3f3f46" strokeWidth="3.4" />
        <circle cx={C} cy={C} r={HOOP} fill="none" stroke="#a1a1aa" strokeWidth="1" />
        {/* Lv3: sét nối giữa các trống. */}
        {stage >= 2 && animate && !bare &&
          Array.from({ length: drums - 1 }, (_, i) => {
            const order = [...Array(drums).keys()].sort((a, b) => DRUM_ANGLES[a] - DRUM_ANGLES[b]);
            const [x1, y1] = drumPos(order[i]);
            const [x2, y2] = drumPos(order[i + 1]);
            const shapes = [1, 2, 3].map((k) => bolt(x1, y1, x2, y2, i * 5 + k));
            return (
              <path key={i} d={shapes[0]} fill="none" stroke="#fef08a" strokeWidth="1.4" opacity="0">
                <animate attributeName="d" values={shapes.join(';')} dur="0.3s" calcMode="discrete" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0;1;0;1;0;0" keyTimes="0;0.1;0.2;0.3;0.4;1" dur="1.8s" begin={`${i * 0.45}s`} calcMode="discrete" repeatCount="indefinite" />
              </path>
            );
          })}
        {Array.from({ length: drums }, (_, i) => {
          const [x, y] = drumPos(i);
          return <Drum key={i} x={x} y={y} beat={-i * 0.75} spin={2.2 + (i % 3) * 0.5} animate={animate && !small} />;
        })}
      </g>
    );
  }
  if (part === 'bodyfx') return <StormSky animate={animate} uid={uid} />;
  if (part !== 'front' || bare) return null;
  // Trước thân: tia điện lách tách quanh viền + ký hiệu tia sét dưới mắt.
  const arcs: [number, number, number, number][] = [
    [200, 250, 0.9, 0],
    [300, 345, 1.1, 0.4],
    [30, 80, 1, 0.7],
    [110, 160, 1.2, 0.2],
  ];
  const pt = (deg: number, r: number) => {
    const a = (deg * Math.PI) / 180;
    return [C + Math.cos(a) * r, C + Math.sin(a) * r] as const;
  };
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      {arcs.slice(0, small ? 2 : 4).map(([a0, a1, dur, off], i) => {
        const [x1, y1] = pt(a0, 53);
        const [x2, y2] = pt(a1, 53);
        const shapes = [0, 1, 2].map((k) => zap(x1, y1, x2, y2, i * 7 + k + 1));
        return (
          <g key={i}>
            <path d={shapes[0]} stroke="#60a5fa" strokeWidth="3.5" strokeOpacity="0.45">
              {animate && <animate attributeName="d" values={shapes.join(';')} dur={`${dur}s`} begin={`${-off}s`} calcMode="discrete" repeatCount="indefinite" />}
              {animate && <animate attributeName="opacity" values="1;0;1;1;0" dur={`${dur * 1.3}s`} begin={`${-off}s`} calcMode="discrete" repeatCount="indefinite" />}
            </path>
            <path d={shapes[0]} stroke="#fffbe6" strokeWidth="1.2">
              {animate && <animate attributeName="d" values={shapes.join(';')} dur={`${dur}s`} begin={`${-off}s`} calcMode="discrete" repeatCount="indefinite" />}
              {animate && <animate attributeName="opacity" values="1;0;1;1;0" dur={`${dur * 1.3}s`} begin={`${-off}s`} calcMode="discrete" repeatCount="indefinite" />}
            </path>
          </g>
        );
      })}
      <path d={`M${C + 2} 72 L${C - 4} 82 L${C + 1} 82 L${C - 3} 92 L${C + 6} 79 L${C + 1} 79 L${C + 4} 72 Z`} fill="#facc15" stroke="#fffbe6" strokeWidth="0.6" />
    </g>
  );
}

/**
 * Nền thân Thần Sét: lòng là bầu trời giông xanh điện → tím than (màu chính),
 * vành vàng kim dày ôm quanh như khung trống, vệt sét vàng mờ vắt ngang và
 * sáng rực lên mỗi lần chớp (vàng là màu điểm nhấn).
 */
function StormSky({ animate, uid }: { animate: boolean; uid: (n: string) => string }) {
  const url = (n: string) => `url(#${uid(n)})`;
  const clouds: [number, number, number, number][] = [
    [30, 28, 22, 9],
    [80, 34, 20, 8],
    [40, 82, 24, 9],
    [84, 78, 18, 7],
  ];
  const veins = [zap(14, 30, 60, 100, 21, 7), zap(96, 22, 66, 96, 34, 6)];
  const flash = { values: '0;0;1;0.2;0.8;0;0', keyTimes: '0;0.8;0.81;0.83;0.85;0.88;1', dur: '4.2s' };
  return (
    <g>
      <defs>
        <radialGradient id={uid('stormsky')} cx="50%" cy="45%" r="55%">
          <stop offset="0" stopColor="#2563eb" />
          <stop offset="0.5" stopColor="#1e1b4b" />
          <stop offset="1" stopColor="#0b1026" />
        </radialGradient>
        <linearGradient id={uid('goldrim')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fef08a" />
          <stop offset="0.5" stopColor="#eab308" />
          <stop offset="1" stopColor="#a16207" />
        </linearGradient>
        <clipPath id={uid('stormclip')}>
          <circle cx={C} cy={C} r="47" />
        </clipPath>
      </defs>
      <circle cx={C} cy={C} r="51" fill={url('stormsky')} />
      <g clipPath={url('stormclip')}>
        {clouds.map(([cx, cy, rx, ry], i) => (
          <ellipse key={i} cx={cx} cy={cy} rx={rx} ry={ry} fill="#0f172a" opacity="0.5">
            {animate && (
              <animateTransform attributeName="transform" type="translate" values={`0 0; ${i % 2 ? -6 : 6} 0; 0 0`} dur={`${7 + i}s`} repeatCount="indefinite" />
            )}
          </ellipse>
        ))}
        {/* Vệt sét vàng mờ trong nền, sáng rực khi chớp. */}
        {veins.map((d, i) => (
          <g key={i}>
            <path d={d} fill="none" stroke="#facc15" strokeWidth="1.2" strokeOpacity="0.35" />
            {animate && (
              <path d={d} fill="none" stroke="#fef08a" strokeWidth="2" opacity="0">
                <animate attributeName="opacity" values={flash.values} keyTimes={flash.keyTimes} dur={flash.dur} begin={`${i * 2.1}s`} repeatCount="indefinite" />
              </path>
            )}
          </g>
        ))}
        {animate && (
          <circle cx={C} cy={C} r="47" fill="#bfdbfe" opacity="0">
            <animate attributeName="opacity" values="0;0;0.28;0.05;0.2;0;0" keyTimes={flash.keyTimes} dur={flash.dur} repeatCount="indefinite" />
          </circle>
        )}
      </g>
      {/* Vành vàng kim ôm quanh thân. */}
      <circle cx={C} cy={C} r="49" fill="none" stroke={url('goldrim')} strokeWidth="4.5" />
      <circle cx={C} cy={C} r="46.6" fill="none" stroke="#fef9c3" strokeOpacity="0.5" strokeWidth="0.7" />
    </g>
  );
}
