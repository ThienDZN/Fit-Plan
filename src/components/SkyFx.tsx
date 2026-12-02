import { memo, useEffect, useRef, useState, type CSSProperties } from 'react';
import LiveBackground from './LiveBackground';
import OceanFx from './OceanFx';

/**
 * Hiệu ứng nền (bản 4.5), nằm sau toàn bộ giao diện (giao diện trong suốt):
 *  - Sao băng mảnh, nhanh, đuôi thon (thường 1 vệt, đôi khi chùm 2–3), trắng teal / vàng ấm.
 *  - Tàu chở hàng ngoài hành tinh ở xa bay ngang rất chậm.
 *  - Cá voi vũ trụ thỉnh thoảng bơi chậm ngang trời.
 *  - Nền động: video hố đen teal (LiveBackground), sao nhấp nháy phủ lên trên.
 *  - Đại dương vũ trụ (OceanFx): sứa phát sáng, phù du, tia sáng xuyên nước.
 * Tắt khi người dùng chọn giảm chuyển động; ngưng khi app chạy nền.
 */
type FlyerKind = 'cruiser' | 'whale';

interface Star {
  id: number;
  gold: boolean;
  style: CSSProperties;
}

interface Flyer {
  id: number;
  kind: FlyerKind;
  dir: 1 | -1;
  /** Sức sống của cá voi lúc xuất hiện (0–1), theo kcal đã đốt hôm nay. */
  vigor: number;
  /** Cá voi có bơi (uốn mình, quẫy đuôi) không: chỉ khi hôm nay đã tập đủ lâu. */
  swim: boolean;
  style: CSSProperties;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];
const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Sao băng: lần đầu sau 1 giây, rồi mỗi 2–5 giây (thỉnh thoảng một chùm 2–3 vệt). */
const STAR_FIRST = 1000;
const STAR_GAP: [number, number] = [2000, 5000];
/** Tối đa bao nhiêu vệt cùng lúc (giữ nhẹ cho WebView Android). */
const STAR_MAX = 8;
/** Tàu chở hàng ngoài hành tinh: lần đầu sau 4 giây, rồi mỗi 14–28 giây. */
const SHIP_FIRST = 4000;
const SHIP_GAP: [number, number] = [14000, 28000];
/** Cá voi vũ trụ: lần đầu sau 2 giây; bơi xong nghỉ 8–20 giây rồi con khác xuất hiện. */
const WHALE_FIRST = 2000;
const WHALE_REST: [number, number] = [8000, 20000];

/** Kích thước gốc (px) và thời gian bay (giây) của từng loại. */
const SPEC: Record<FlyerKind, { w: number; h: number; dur: [number, number]; scale: [number, number] }> = {
  cruiser: { w: 260, h: 80, dur: [32, 48], scale: [0.45, 0.7] },
  whale: { w: 520, h: 175, dur: [28, 40], scale: [0.5, 0.72] },
};

/** Tàu chở hàng ở xa: bóng tối nhiều khoang, đèn cửa sổ li ti, ba động cơ cam, đèn đỉnh ăng-ten. */
const CruiserArt = memo(function CruiserArt() {
  return (
    <svg viewBox="0 0 260 80" width="100%" height="100%" aria-hidden="true">
      <defs>
        <radialGradient id="sx-eng">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.5" stopColor="#4fd8e0" />
          <stop offset="1" stopColor="#4fd8e0" stopOpacity="0" />
        </radialGradient>
      </defs>
      {[28, 40, 52].map((y) => (
        <circle key={y} cx="10" cy={y} r="8" fill="url(#sx-eng)" className="sx-eng" />
      ))}
      <path d="M14 22h40l10-10h70l10 10h66c20 0 36 8 46 18-10 10-26 18-46 18H154l-10 10H74L64 58H14Z" fill="#020a0e" />
      <path d="M64 12h70l10 10h66c20 0 36 8 46 18" stroke="#6fbccb" strokeOpacity="0.5" strokeWidth="0.8" fill="none" />
      {Array.from({ length: 16 }, (_, i) => (
        <rect key={i} x={70 + i * 9} y={i % 3 === 0 ? 30 : 36} width="3" height="2" fill="#ffd27a" opacity={i % 4 === 1 ? 0.25 : 0.85} />
      ))}
      <path d="M100 12V2" stroke="#123a48" strokeWidth="1.2" />
      <circle cx="100" cy="2" r="1.8" fill="#ff2d55" className="sx-light" />
    </svg>
  );
});

/**
 * Cá voi vũ trụ (tự vẽ): cá voi lưng gù bơi sang phải. Lưng xanh đen, bụng sáng
 * hơn (đổ bóng ngược như cá voi thật), viền sáng teal, u sần trên đầu, rãnh họng,
 * vây ngực dài mép gợn sóng, đuôi hai thuỳ, đốm phát quang dọc thân, bụi sao sau đuôi.
 * Bơi: nửa sau thân uốn lên/xuống (SMIL morph path), đuôi bám cuống và quất trễ nhịp;
 * vây ngực, bụi sao, nhấp nhô dùng CSS.
 */
/** Đốm phát quang dọc thân: [x, y, bán kính]. */
const WHALE_SPOTS: [number, number, number][] = [
  [318, 70, 1.4], [296, 66, 1.1], [274, 64, 1.6], [252, 63, 1.1], [230, 64, 1.4], [208, 66, 1],
  [186, 70, 1.3], [160, 74, 1], [134, 78, 1.2], [108, 82, 0.9], [262, 76, 0.8], [220, 78, 0.9], [178, 82, 0.8],
];
/** Bụi sao sau đuôi: [x, y, bán kính, độ trễ giây]. */
const WHALE_DUST: [number, number, number, number][] = [
  [30, 84, 1.4, 0], [14, 90, 1, 0.5], [-4, 80, 1.6, 1.1], [-22, 94, 1.1, 0.3], [-40, 86, 1.3, 1.6],
  [-58, 78, 0.9, 0.8], [-76, 92, 1.2, 2], [-94, 84, 0.8, 1.3], [-108, 96, 1, 2.4], [6, 74, 0.8, 1.9],
];

/** Nhịp quạt đuôi (giây) khi chưa tập → khi đầy sức. Thân, cuống đuôi, đuôi cùng nhịp. */
const WHALE_STROKE: [number, number] = [3.4, 1.8];
/** Biên độ uốn cuống đuôi (px trong viewBox) khi chưa tập → khi đầy sức. */
const WHALE_BEND: [number, number] = [6, 11];

/** Khung xương đường viền thân: [lệnh, toạ độ...]. Điểm có x < 172 sẽ bị uốn. */
const WHALE_BODY: [string, number[]][] = [
  ['M', [392, 86]],
  ['C', [392, 80, 386, 74, 374, 71]],
  ['C', [352, 66, 320, 60, 285, 57]],
  ['C', [245, 54, 205, 57, 172, 62]],
  ['C', [160, 64, 152, 62, 146, 57]],
  ['C', [142, 54, 138, 56, 134, 62]],
  ['C', [110, 68, 84, 76, 62, 81]],
  ['C', [56, 82, 52, 83, 48, 84]],
  ['L', [48, 89]],
  ['C', [56, 90, 66, 92, 80, 95]],
  ['C', [120, 104, 170, 112, 230, 116]],
  ['C', [280, 120, 330, 118, 360, 108]],
  ['C', [378, 102, 390, 95, 392, 86]],
];

/** Đường thân với nửa sau uốn theo biên độ a: càng gần đuôi càng lệch (bậc hai). */
function whaleBody(a: number): string {
  const bend = (x: number, y: number) => {
    if (x >= 172) return y;
    const t = (172 - x) / 124;
    return +(y + a * t * t).toFixed(2);
  };
  return (
    WHALE_BODY.map(([cmd, pts]) => {
      const out: number[] = [];
      for (let i = 0; i < pts.length; i += 2) out.push(pts[i], bend(pts[i], pts[i + 1]));
      return cmd + out.join(' ');
    }).join('') + 'Z'
  );
}

/** Chuỗi khung hình: thẳng → đuôi lên → thẳng → đuôi xuống → thẳng. */
const whaleBodyFrames = (bend: number) => [0, -bend, 0, bend, 0].map(whaleBody).join(';');
const WHALE_EASE = '0.45 0 0.55 1;0.45 0 0.55 1;0.45 0 0.55 1;0.45 0 0.55 1';

const WhaleArt = memo(function WhaleArt({ vigor, swim }: { vigor: number; swim: boolean }) {
  const STROKE = +(WHALE_STROKE[0] + (WHALE_STROKE[1] - WHALE_STROKE[0]) * vigor).toFixed(2);
  const BEND = +(WHALE_BEND[0] + (WHALE_BEND[1] - WHALE_BEND[0]) * vigor).toFixed(2);
  const spotGlow = 0.45 + 0.55 * vigor;
  return (
    <svg viewBox="-120 0 520 175" width="100%" height="100%" aria-hidden="true" className={swim ? undefined : 'wh-still'}>
      <defs>
        <linearGradient id="wh-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#14485a" />
          <stop offset="0.45" stopColor="#0a2832" />
          <stop offset="0.8" stopColor="#1d5664" />
          <stop offset="1" stopColor="#3d8593" />
        </linearGradient>
        <linearGradient id="wh-fin" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1d5562" />
          <stop offset="1" stopColor="#06161d" />
        </linearGradient>
        <linearGradient id="wh-rim" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#9ff3f5" stopOpacity="0.1" />
          <stop offset="0.4" stopColor="#9ff3f5" stopOpacity="0.6" />
          <stop offset="1" stopColor="#e6fbff" stopOpacity="0.95" />
        </linearGradient>
        <radialGradient id="wh-glow" cx="0.55" cy="0.5" r="0.55">
          <stop offset="0" stopColor="#4fd8e0" stopOpacity="0.3" />
          <stop offset="1" stopColor="#4fd8e0" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="wh-eye">
          <stop offset="0" stopColor="#e6fbff" />
          <stop offset="0.4" stopColor="#9ff3f5" />
          <stop offset="1" stopColor="#4fd8e0" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Quầng sáng mờ quanh thân. */}
      <ellipse cx="220" cy="92" rx="200" ry="72" fill="url(#wh-glow)" opacity={0.35 + 0.65 * vigor} />
      {/* Bụi sao trôi sau đuôi. */}
      {WHALE_DUST.map(([x, y, r, d], i) => (
        <circle key={i} className="wh-dust" cx={x} cy={y} r={r} fill="#d6f6f8" fillOpacity={spotGlow} style={{ animationDelay: `${d}s` }} />
      ))}
      {/* Vây ngực phía xa (khuất sau thân, tối hơn). */}
      <path d="M292 100C282 92 262 84 238 80C252 90 268 98 284 105Z" fill="#051319" opacity="0.9" />
      {/* Đuôi: hai thuỳ nhọn, mép sau gợn sóng, rãnh giữa. Nhóm ngoài bám theo cuống
          đuôi lên/xuống; nhóm trong quất trễ nửa nhịp như ngọn roi. */}
      <g>
        {swim && (
          <animateTransform
          attributeName="transform"
          type="translate"
          values={`0 0;0 ${-BEND};0 0;0 ${BEND};0 0`}
          keyTimes="0;0.25;0.5;0.75;1"
          calcMode="spline"
          keySplines={WHALE_EASE}
          dur={`${STROKE}s`}
          repeatCount="indefinite"
        />
          )}
        <g>
          {swim && (
          <animateTransform
            attributeName="transform"
            type="rotate"
            values="0 48 86;16 48 86;0 48 86;-16 48 86;0 48 86"
            keyTimes="0;0.25;0.5;0.75;1"
            calcMode="spline"
            keySplines={WHALE_EASE}
            dur={`${STROKE}s`}
            begin={`${-STROKE * 0.15}s`}
            repeatCount="indefinite"
          />
          )}
          <path
            d="M48 84C40 78 26 66 6 50C8 56 10 60 12 63C14 67 16 70 18 74C20 78 21 82 24 86C21 90 20 94 18 98C16 102 14 105 12 109C10 112 8 116 6 122C26 106 40 94 48 89Z"
            fill="url(#wh-fin)"
            stroke="url(#wh-rim)"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          {/* Gân giữa đuôi. */}
          <path d="M46 86.5C38 86 30 86 24 86" stroke="#9ff3f5" strokeOpacity="0.3" strokeWidth="0.7" fill="none" />
        </g>
      </g>
      {/* Thân: đầu dẹt, lưng cong, vây lưng nhỏ, cuống đuôi thon, bụng/họng phình. */}
      <path d={whaleBody(0)} fill="url(#wh-body)" stroke="url(#wh-rim)" strokeWidth="1.8">
        {swim && (
          <animate
          attributeName="d"
          values={whaleBodyFrames(BEND)}
          keyTimes="0;0.25;0.5;0.75;1"
          calcMode="spline"
          keySplines={WHALE_EASE}
          dur={`${STROKE}s`}
          repeatCount="indefinite"
        />
          )}
      </path>
      {/* Rãnh họng. */}
      <g stroke="#9ff3f5" strokeOpacity="0.16" strokeWidth="0.7" fill="none">
        <path d="M386 96C352 106 312 112 262 113" />
        <path d="M382 100C350 110 312 115 266 116" />
        <path d="M376 104C348 112 314 117 280 118" />
        <path d="M368 107C344 114 318 118 296 118" />
      </g>
      {/* Miệng. */}
      <path d="M392 88C376 92 356 94 334 93" stroke="#9ff3f5" strokeOpacity="0.4" strokeWidth="0.9" fill="none" />
      {/* U sần trên đầu. */}
      <g fill="#6fbccb" opacity="0.55">
        <circle cx="382" cy="77" r="1.2" />
        <circle cx="370" cy="73.5" r="1.1" />
        <circle cx="358" cy="71" r="1" />
        <circle cx="376" cy="83" r="0.9" />
        <circle cx="364" cy="80" r="0.9" />
      </g>
      {/* Mắt phát sáng. */}
      <circle cx="340" cy="89" r="5.5" fill="url(#wh-eye)" opacity="0.7" />
      <circle cx="340" cy="89" r="1.8" fill="#e6fbff" />
      {/* Vây ngực phía gần: dài, mép trước gợn sóng (quẫy quanh gốc vây). */}
      <g className="wh-fin">
        <path
          d="M306 104C300 114 290 124 276 133C272 131 270 133 268 137C258 143 246 149 232 154C228 152 226 154 224 158C212 162 200 164 190 165C204 154 236 136 262 120C276 112 288 104 296 100Z"
          fill="url(#wh-fin)"
          stroke="url(#wh-rim)"
          strokeWidth="0.9"
        />
      </g>
      {/* Đốm phát quang dọc thân. */}
      {WHALE_SPOTS.map(([x, y, r], i) => {
        // Đốm ở nửa sau thân đi theo độ uốn tại vị trí của nó (nhóm ngoài dịch,
        // đốm bên trong vẫn nhấp nháy bằng CSS).
        const k = swim && x < 172 ? +(((172 - x) / 124) ** 2 * BEND).toFixed(2) : 0;
        const dot = <circle className="wh-spot" cx={x} cy={y} r={r} fill="#d6f6f8" fillOpacity={spotGlow} style={{ animationDelay: `${(i % 5) * 0.6}s` }} />;
        if (!k) return <g key={i}>{dot}</g>;
        return (
          <g key={i}>
            <animateTransform
              attributeName="transform"
              type="translate"
              values={`0 0;0 ${-k};0 0;0 ${k};0 0`}
              keyTimes="0;0.25;0.5;0.75;1"
              calcMode="spline"
              keySplines={WHALE_EASE}
              dur={`${STROKE}s`}
              repeatCount="indefinite"
            />
            {dot}
          </g>
        );
      })}
    </svg>
  );
});

const ART: Record<FlyerKind, React.ComponentType<{ vigor: number; swim: boolean }>> = {
  cruiser: CruiserArt,
  whale: WhaleArt,
};

/** Sao nhấp nháy: vị trí cố định, tạo một lần. */
const TWINKLES = Array.from({ length: 20 }, (_, i) => {
  const color = pick(['#ffffff', '#7cf7ff', '#cffafe', '#fff3b0']);
  return {
  id: i,
  style: {
    top: `${rnd(0, 100)}%`,
    left: `${rnd(0, 100)}%`,
    width: `${rnd(1.5, 3.2)}px`,
    height: `${rnd(1.5, 3.2)}px`,
    animationDuration: `${rnd(2, 5)}s`,
    animationDelay: `${rnd(0, 5)}s`,
    background: color,
    color,
  } as CSSProperties,
  };
});

/** Lớp không gian luôn hiện (kể cả khi người dùng chọn giảm chuyển động thì đứng yên). */
const SpaceBackdrop = memo(function SpaceBackdrop() {
  return (
    <>
      <LiveBackground />
      <OceanFx />
      {TWINKLES.map((t) => (
        <span key={t.id} className="sky-twinkle" style={t.style} />
      ))}
    </>
  );
});

/**
 * vigor (0–1): kcal đã đốt hôm nay so với mức đầy (App tính). Cá voi càng khoẻ
 * càng sáng, trôi nhanh, quạt đuôi mạnh; chưa tập thì mờ và trôi lờ đờ.
 * swim: chỉ khi hôm nay đã tập đủ lâu cá voi mới thật sự bơi (uốn mình, quẫy đuôi);
 * chưa đủ thì thân cứng, chỉ trôi.
 */
function SkyFx({ vigor = 0, swim = false }: { vigor?: number; swim?: boolean }) {
  const vigorRef = useRef(vigor);
  vigorRef.current = Math.max(0, Math.min(1, vigor));
  const swimRef = useRef(swim);
  swimRef.current = swim;
  const [stars, setStars] = useState<Star[]>([]);
  const [flyers, setFlyers] = useState<Flyer[]>([]);
  const idRef = useRef(0);

  useEffect(() => {
    if (reducedMotion()) return;
    const timers: number[] = [];
    let alive = true;
    const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));

    const spawnStar = () => {
      if (!alive) return;
      if (!document.hidden) {
        // Thường 1 vệt, đôi khi chùm 2–3 vệt cùng hướng (phải-trên xuống trái-dưới).
        const count = Math.random() < 0.7 ? 1 : 2 + Math.floor(Math.random() * 2);
        const rot = rnd(145, 165);
        for (let k = 0; k < count; k++) {
          const id = ++idRef.current;
          const dur = rnd(0.6, 1.1);
          const delay = k * rnd(0.2, 0.6);
          setStars((s) => [
            ...s.slice(-(STAR_MAX - 1)),
            {
              id,
              gold: Math.random() < 0.2,
              style: {
                top: `${rnd(-5, 50)}%`,
                left: `${rnd(30, 105)}%`,
                width: `${rnd(90, 200)}px`,
                animationDuration: `${dur}s`,
                animationDelay: `${delay}s`,
                ['--rot' as string]: `${rot + rnd(-2.5, 2.5)}deg`,
                ['--dist' as string]: `${rnd(320, 560)}px`,
              },
            },
          ]);
          later(() => setStars((s) => s.filter((x) => x.id !== id)), (dur + delay) * 1000 + 200);
        }
      }
      later(spawnStar, rnd(...STAR_GAP));
    };

    const launch = (kind: FlyerKind) => {
      const spec = SPEC[kind];
      const id = ++idRef.current;
      const v = vigorRef.current;
      const dur = kind === 'whale' ? lerp(44, 24, v) * rnd(0.9, 1.1) : rnd(...spec.dur);
      const scale = rnd(...spec.scale);
      setFlyers((f) => [
        ...f,
        {
          id,
          kind,
          dir: Math.random() < 0.5 ? 1 : -1,
          vigor: v,
          swim: swimRef.current,
          style: {
            top: `${rnd(8, 72)}%`,
            width: `${spec.w * scale}px`,
            height: `${spec.h * scale}px`,
            animationDuration: `${dur}s`,
            // Vật ở xa (nhỏ) mờ hơn để có chiều sâu.
            opacity: kind === 'whale' ? lerp(0.6, 1, v) : 0.55,
          },
        },
      ]);
      later(() => setFlyers((f) => f.filter((x) => x.id !== id)), dur * 1000 + 300);
      return dur;
    };

    const spawnShip = () => {
      if (!alive) return;
      if (!document.hidden) launch('cruiser');
      later(spawnShip, rnd(...SHIP_GAP));
    };
    const spawnWhale = () => {
      if (!alive) return;
      const dur = document.hidden ? 0 : launch('whale');
      later(spawnWhale, dur * 1000 + rnd(...WHALE_REST));
    };

    later(spawnStar, STAR_FIRST);
    later(spawnShip, SHIP_FIRST);
    later(spawnWhale, WHALE_FIRST);
    return () => {
      alive = false;
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  return (
    <div className="sky-fx" aria-hidden="true">
      <SpaceBackdrop />
      {stars.map((s) => (
        <span key={s.id} className={s.gold ? 'shooting-star gold' : 'shooting-star'} style={s.style} />
      ))}
      {flyers.map((f) => {
        const Art = ART[f.kind];
        return (
          <div key={f.id} className={`flyer ${f.kind} ${f.dir === 1 ? 'ltr' : 'rtl'}`} style={f.style}>
            <span className="flyer-trail" />
            <div className="flyer-body">
              <Art vigor={f.vigor} swim={f.swim} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default memo(SkyFx);
