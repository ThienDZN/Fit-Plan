import { useEffect, useRef, useState, type CSSProperties } from 'react';
import EarthImpact from './EarthImpact';

/**
 * Hiệu ứng nền (bản 4.5), nằm sau toàn bộ giao diện (giao diện trong suốt):
 *  - Sao băng lướt qua liên tục, thỉnh thoảng một chùm 2–3 vệt.
 *  - Tàu vũ trụ bay ngang: chiến đấu cơ, tàu chở hàng ở xa (bóng tối, đèn sáng).
 *  - Đoàn tàu bóng đêm: thân tàu tối như bóng đen, cửa sổ vàng ấm, chạy ngang trời.
 *  - Lớp không gian tĩnh: tinh vân trôi chậm, sao nhấp nháy, sao Hoả (ảnh thật).
 *  - Mỗi lần mở app: Trái Đất hiện ra, rồi bị thiên thạch đâm nổ tung (EarthImpact).
 * Tự vẽ bằng SVG theo kiểu dáng chung của tàu khoa học viễn tưởng.
 * Tắt khi người dùng chọn giảm chuyển động; ngưng khi app chạy nền.
 */
type FlyerKind = 'train' | 'fighter' | 'cruiser';

interface Star {
  id: number;
  style: CSSProperties;
}

interface Flyer {
  id: number;
  kind: FlyerKind;
  dir: 1 | -1;
  style: CSSProperties;
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];
const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Sao băng: lần đầu sau 0,8 giây, rồi mỗi 1,2–3,5 giây. */
const STAR_FIRST = 800;
const STAR_GAP: [number, number] = [1200, 3500];
/** Tàu vũ trụ: lần đầu sau 4 giây, rồi mỗi 9–20 giây. */
const SHIP_FIRST = 4000;
const SHIP_GAP: [number, number] = [9000, 20000];
/** Đoàn tàu bóng đêm: lần đầu sau 5 giây, rồi mỗi 25–50 giây. */
const TRAIN_FIRST = 5000;
const TRAIN_GAP: [number, number] = [25000, 50000];

/** Kích thước gốc (px) và thời gian bay (giây) của từng loại. */
const SPEC: Record<FlyerKind, { w: number; h: number; dur: [number, number]; scale: [number, number] }> = {
  train: { w: 640, h: 70, dur: [16, 22], scale: [0.6, 0.9] },
  fighter: { w: 120, h: 50, dur: [3.5, 5.5], scale: [0.6, 1] },
  cruiser: { w: 260, h: 80, dur: [32, 48], scale: [0.45, 0.7] },
};

/** Cửa sổ sáng/tắt cố định cho mỗi toa (tạo một lần để không nhấp nháy khi vẽ lại). */
const LIT = Array.from({ length: 5 }, () => Array.from({ length: 6 }, () => Math.random() > 0.22));

/**
 * Đoàn tàu bóng đêm: thân tàu đen như bóng in trên trời, viền sáng mảnh,
 * cửa sổ vàng ấm (vài ô tắt đèn), đèn pha phía trước, đèn đỏ ở toa cuối,
 * ống khói nhả bụi sao, dải ray sao mờ bên dưới. Vẽ hướng sang phải.
 */
function TrainArt() {
  return (
    <svg viewBox="0 0 640 70" width="100%" height="100%" aria-hidden="true">
      <defs>
        <linearGradient id="nt-hull" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1a1233" />
          <stop offset="1" stopColor="#05030c" />
        </linearGradient>
        <radialGradient id="nt-win">
          <stop offset="0" stopColor="#fff1c2" />
          <stop offset="1" stopColor="#ffb347" />
        </radialGradient>
        <linearGradient id="nt-beam" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff1c2" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff1c2" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="nt-rail" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#a78bfa" stopOpacity="0" />
          <stop offset="0.6" stopColor="#c4b5fd" stopOpacity="0.5" />
          <stop offset="1" stopColor="#c4b5fd" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Dải ray sao */}
      <rect x="0" y="63" width="640" height="1.5" fill="url(#nt-rail)" />

      {/* Toa khách */}
      {LIT.map((wins, i) => {
        const x = 4 + i * 92;
        return (
          <g key={i}>
            <path d={`M${x} 60V30c0-6 4-10 10-10h66c6 0 10 4 10 10v30Z`} fill="url(#nt-hull)" />
            <path d={`M${x + 2} 26c1-4 5-6 10-6h66c5 0 9 2 10 6`} stroke="#8b7bd8" strokeOpacity="0.55" strokeWidth="1" fill="none" />
            {wins.map((on, w) => (
              <rect
                key={w}
                x={x + 9 + w * 13}
                y="32"
                width="8"
                height="10"
                rx="1.5"
                fill={on ? 'url(#nt-win)' : '#140d29'}
                className={on ? 'nt-win' : undefined}
                style={on ? { animationDelay: `${(i * 6 + w) * 0.37}s` } : undefined}
              />
            ))}
            <circle cx={x + 18} cy="61" r="3.5" fill="#05030c" stroke="#3b2a73" />
            <circle cx={x + 72} cy="61" r="3.5" fill="#05030c" stroke="#3b2a73" />
            <rect x={x + 90} y="46" width="4" height="4" fill="#05030c" />
          </g>
        );
      })}
      {/* Đèn đỏ toa cuối */}
      <circle cx="4" cy="48" r="2.4" fill="#ff2d55" className="nt-tail" />

      {/* Đầu máy kiểu tàu hơi nước, bóng tối */}
      <g transform="translate(464 0)">
        <path d="M0 60V22h34v-8h10v8h40c18 0 30 10 34 22l8 16Z" fill="url(#nt-hull)" />
        <path d="M84 22c18 0 30 10 34 22" stroke="#8b7bd8" strokeOpacity="0.6" strokeWidth="1" fill="none" />
        {/* ống khói */}
        <path d="M52 22V8h12v14Z" fill="url(#nt-hull)" />
        <path d="M50 8h16" stroke="#8b7bd8" strokeOpacity="0.6" strokeWidth="1.5" />
        {/* buồng lái có đèn */}
        <rect x="8" y="28" width="16" height="12" rx="2" fill="url(#nt-win)" className="nt-win" />
        <circle cx="124" cy="50" r="3" fill="#fff1c2" />
        <path d="M126 46 176 34v32Z" fill="url(#nt-beam)" className="nt-beam" />
        <circle cx="22" cy="61" r="6" fill="#05030c" stroke="#3b2a73" />
        <circle cx="48" cy="61" r="6" fill="#05030c" stroke="#3b2a73" />
        <circle cx="74" cy="61" r="6" fill="#05030c" stroke="#3b2a73" />
        {/* bụi sao từ ống khói */}
        {[0, 1, 2, 3].map((k) => (
          <circle key={k} cx="58" cy="6" r={2.5 + k} fill="#e9e3ff" className="nt-puff" style={{ animationDelay: `${k * 0.45}s` }} />
        ))}
      </g>
    </svg>
  );
}

/** Chiến đấu cơ: bóng tối thân mũi tên, viền sáng mảnh, đèn định vị, luồng động cơ xanh. */
function FighterArt() {
  return (
    <svg viewBox="0 0 120 50" width="100%" height="100%" aria-hidden="true">
      <defs>
        <linearGradient id="sx-jet" x1="1" y1="0" x2="0" y2="0">
          <stop offset="0" stopColor="#e0faff" />
          <stop offset="0.3" stopColor="#38e8ff" />
          <stop offset="1" stopColor="#38e8ff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M0 22h30v3H0ZM0 27h30v3H0Z" fill="url(#sx-jet)" className="sx-jet" />
      <path d="M38 6 62 20H48ZM38 44 62 30H48Z" fill="#0a0618" stroke="#5b4f8a" strokeWidth="0.8" />
      <path d="M28 18h50c20 0 34 4 42 7-8 3-22 7-42 7H28Z" fill="#0a0618" />
      <path d="M30 18h48c20 0 34 4 42 7" stroke="#8b7bd8" strokeOpacity="0.7" strokeWidth="0.8" fill="none" />
      <circle cx="40" cy="7" r="1.6" fill="#ff2d55" className="sx-light" />
      <circle cx="40" cy="43" r="1.6" fill="#5ef2a8" className="sx-light" />
      <circle cx="96" cy="25" r="1.4" fill="#fff1c2" />
    </svg>
  );
}

/** Tàu chở hàng ở xa: bóng tối nhiều khoang, đèn cửa sổ li ti, ba động cơ cam, đèn đỉnh ăng-ten. */
function CruiserArt() {
  return (
    <svg viewBox="0 0 260 80" width="100%" height="100%" aria-hidden="true">
      <defs>
        <radialGradient id="sx-eng">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.5" stopColor="#ff8a2b" />
          <stop offset="1" stopColor="#ff8a2b" stopOpacity="0" />
        </radialGradient>
      </defs>
      {[28, 40, 52].map((y) => (
        <circle key={y} cx="10" cy={y} r="8" fill="url(#sx-eng)" className="sx-eng" />
      ))}
      <path d="M14 22h40l10-10h70l10 10h66c20 0 36 8 46 18-10 10-26 18-46 18H154l-10 10H74L64 58H14Z" fill="#0a0618" />
      <path d="M64 12h70l10 10h66c20 0 36 8 46 18" stroke="#8b7bd8" strokeOpacity="0.5" strokeWidth="0.8" fill="none" />
      {Array.from({ length: 16 }, (_, i) => (
        <rect key={i} x={70 + i * 9} y={i % 3 === 0 ? 30 : 36} width="3" height="2" fill="#ffd27a" opacity={i % 4 === 1 ? 0.25 : 0.85} />
      ))}
      <path d="M100 12V2" stroke="#3b2a73" strokeWidth="1.2" />
      <circle cx="100" cy="2" r="1.8" fill="#ff2d55" className="sx-light" />
    </svg>
  );
}

/**
 * Tàu vòng xuyến (tự vẽ theo ý tưởng tàu có vòng quay tạo trọng lực nhân tạo):
 * thân trục dài, hai vòng xuyến quay quanh trục, cụm động cơ phía sau, bồn
 * nhiên liệu giữa hai vòng, mũi cảm biến phía trước. Vỏ kim loại trắng xám.
 * Vòng ở gần người xem được vẽ đè lên thân tàu để có chiều sâu.
 */
/** Một vòng quay hết bao lâu (giây). */
const RS_PERIOD = 6;

function RingShipArt() {
  const rings = [170, 318];
  /* Ánh nắng chiếu từ trên-trái: mép trên-trái sáng, dưới-phải chìm vào bóng tối. */
  const ring = (cx: number, front: boolean) => (
    <g key={`${cx}-${front}`} clipPath={front ? `url(#rs-front-${cx})` : undefined}>
      <path
        d={`M${cx} 16a38 94 0 1 0 0.01 0ZM${cx} 36a23 74 0 1 1-0.01 0Z`}
        fill="url(#rs-metal)"
        fillRule="evenodd"
      />
      {/* Bóng đổ lên nửa dưới vòng */}
      <path d={`M${cx} 16a38 94 0 1 0 0.01 0ZM${cx} 36a23 74 0 1 1-0.01 0Z`} fill="url(#rs-shade)" fillRule="evenodd" />
      {!front && (
        <>
          <ellipse cx={cx - 4} cy="110" rx="19" ry="70" fill="url(#rs-inner)" />
          {/* Cửa sổ khu ở mặt trong vòng, chạy theo vòng quay */}
          <ellipse cx={cx - 4} cy="110" rx="19" ry="70" fill="none" stroke="#ffcf7a" strokeWidth="3.5" strokeDasharray="5 15" className="rs-spin" opacity="0.9" />
        </>
      )}
      {/* Mảng tấm vỏ tối/sáng xen kẽ trên mép vòng: thấy rõ vòng đang quay */}
      <ellipse cx={cx} cy="110" rx="31" ry="84" fill="none" stroke="#2c3038" strokeOpacity="0.75" strokeWidth="9" strokeDasharray="10 30" className="rs-spin" />
      <ellipse cx={cx} cy="110" rx="31" ry="84" fill="none" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="2.5" strokeDasharray="4 36" strokeDashoffset="-20" className="rs-spin" />
    </g>
  );
  return (
    <svg viewBox="0 0 440 220" width="100%" height="100%" aria-hidden="true">
      <defs>
        <linearGradient id="rs-metal" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#3c4049" />
          <stop offset="0.3" stopColor="#a7abb5" />
          <stop offset="0.5" stopColor="#e6e8ee" />
          <stop offset="0.75" stopColor="#8d929d" />
          <stop offset="1" stopColor="#2f333b" />
        </linearGradient>
        <linearGradient id="rs-shade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.45" stopColor="#05060a" stopOpacity="0" />
          <stop offset="1" stopColor="#05060a" stopOpacity="0.7" />
        </linearGradient>
        <linearGradient id="rs-hull" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e9eaef" />
          <stop offset="0.45" stopColor="#a4a8b2" />
          <stop offset="1" stopColor="#363a43" />
        </linearGradient>
        <radialGradient id="rs-inner" cx="0.3" cy="0.4" r="0.8">
          <stop offset="0" stopColor="#23262e" />
          <stop offset="1" stopColor="#08090c" />
        </radialGradient>
        <radialGradient id="rs-exhaust">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.35" stopColor="#8fc8ff" />
          <stop offset="1" stopColor="#3a6fff" stopOpacity="0" />
        </radialGradient>
        {rings.map((cx) => (
          <clipPath key={cx} id={`rs-front-${cx}`}>
            <rect x={cx} y="0" width="60" height="220" />
          </clipPath>
        ))}
      </defs>

      <ellipse cx="24" cy="110" rx="20" ry="9" fill="url(#rs-exhaust)" className="rs-exhaust" opacity="0.8" />

      {rings.map((cx) => ring(cx, false))}

      <rect x="44" y="102" width="330" height="16" rx="6" fill="url(#rs-hull)" />
      <path d="M30 94h44v32H30Z" fill="url(#rs-hull)" />
      <path d="M22 100h10v20H22Z" fill="#5d6270" />
      <path d="M74 90h30v40H74Z" fill="url(#rs-hull)" />
      <path d="M80 90v40M88 90v40M96 90v40" stroke="#3a3e48" strokeOpacity="0.5" strokeWidth="0.6" />
      {[88, 132].map((y) => (
        <rect key={y} x="208" y={y - 6} width="80" height="12" rx="6" fill="url(#rs-hull)" />
      ))}
      <rect x="214" y="104" width="68" height="12" rx="6" fill="#b89a5a" opacity="0.8" />
      {/* Ba nan mỗi vòng quay quanh trục: nhìn ngang nên nan co lại rồi duỗi ra. */}
      {rings.map((cx) =>
        [0, 1, 2].map((k) => (
          <line
            key={`${cx}-${k}`}
            x1={cx}
            y1="110"
            x2={cx}
            y2="38"
            stroke="#8d929d"
            strokeWidth="2.6"
            className="rs-spoke"
            style={{ animationDelay: `${-(k * RS_PERIOD) / 3}s` }}
          />
        )),
      )}
      <path d="M360 98h40l14 6v12l-14 6h-40Z" fill="url(#rs-hull)" />
      <path d="M414 106h18M414 114h14" stroke="#a7abb5" strokeWidth="0.9" />
      <rect x="372" y="105" width="18" height="3" rx="1.5" fill="#bfe9ff" opacity="0.65" />

      {rings.map((cx) => ring(cx, true))}

      <circle cx="432" cy="106" r="1.6" fill="#ff3b5c" className="sx-light" />
    </svg>
  );
}

const ART: Record<FlyerKind, () => React.ReactElement> = {
  train: TrainArt,
  fighter: FighterArt,
  cruiser: CruiserArt,
};

/** Sao nhấp nháy: vị trí cố định, tạo một lần. */
const TWINKLES = Array.from({ length: 32 }, (_, i) => {
  const color = pick(['#ffffff', '#7cf7ff', '#ffd6f6', '#fff3b0']);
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
function SpaceBackdrop() {
  return (
    <>
      <span className="sky-nebula n1" />
      <span className="sky-nebula n2" />
      <span className="sky-nebula n3" />
      {TWINKLES.map((t) => (
        <span key={t.id} className="sky-twinkle" style={t.style} />
      ))}
      {/* Sao Hoả: ảnh thật NASA/ESA Hubble (phạm vi công cộng). */}
      <div className="sky-planet" style={{ backgroundImage: `url(${import.meta.env.BASE_URL}mars.jpg)` }} />
      {/* Trạm tàu vòng xuyến neo cạnh sao Hoả: đứng yên, chỉ có vòng quay và trôi rất nhẹ. */}
      <div className="sky-station">
        <RingShipArt />
      </div>
    </>
  );
}

export default function SkyFx() {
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
        const count = Math.random() < 0.25 ? 2 + Math.floor(Math.random() * 2) : 1;
        const top = rnd(-5, 55);
        const left = rnd(30, 110);
        const rot = rnd(135, 160);
        for (let k = 0; k < count; k++) {
          const id = ++idRef.current;
          const dur = rnd(1, 1.8);
          const delay = k * rnd(0.12, 0.35);
          setStars((s) => [
            ...s.slice(-7),
            {
              id,
              style: {
                top: `${top + k * rnd(3, 7)}%`,
                left: `${left + k * rnd(-6, 6)}%`,
                width: `${rnd(140, 260)}px`,
                animationDuration: `${dur}s`,
                animationDelay: `${delay}s`,
                ['--rot' as string]: `${rot + k * rnd(-3, 3)}deg`,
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
      const dur = rnd(...spec.dur);
      const scale = rnd(...spec.scale);
      setFlyers((f) => [
        ...f,
        {
          id,
          kind,
          dir: Math.random() < 0.5 ? 1 : -1,
          style: {
            top: `${rnd(8, 72)}%`,
            width: `${spec.w * scale}px`,
            height: `${spec.h * scale}px`,
            animationDuration: `${dur}s`,
            // Vật ở xa (nhỏ) mờ hơn để có chiều sâu.
            opacity: kind === 'cruiser' ? 0.55 : 0.6 + scale * 0.35,
          },
        },
      ]);
      later(() => setFlyers((f) => f.filter((x) => x.id !== id)), dur * 1000 + 300);
    };

    const spawnShip = () => {
      if (!alive) return;
      if (!document.hidden) launch(pick<FlyerKind>(['fighter', 'fighter', 'cruiser']));
      later(spawnShip, rnd(...SHIP_GAP));
    };
    const spawnTrain = () => {
      if (!alive) return;
      if (!document.hidden) launch('train');
      later(spawnTrain, rnd(...TRAIN_GAP));
    };

    later(spawnStar, STAR_FIRST);
    later(spawnShip, SHIP_FIRST);
    later(spawnTrain, TRAIN_FIRST);
    return () => {
      alive = false;
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  return (
    <div className="sky-fx" aria-hidden="true">
      <SpaceBackdrop />
      <EarthImpact />
      {stars.map((s) => (
        <span key={s.id} className="shooting-star" style={s.style} />
      ))}
      {flyers.map((f) => {
        const Art = ART[f.kind];
        return (
          <div key={f.id} className={`flyer ${f.kind} ${f.dir === 1 ? 'ltr' : 'rtl'}`} style={f.style}>
            <span className="flyer-trail" />
            <div className="flyer-body">
              <Art />
            </div>
          </div>
        );
      })}
    </div>
  );
}
