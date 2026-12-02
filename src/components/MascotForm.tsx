import { useContext, useId, type CSSProperties } from 'react';
import { SkinContext } from './cosmetics';
import { SKIN_PALETTES, type PupilShape } from './skins';
import { activeFx, ART_SKINS, moreCount, OCEAN_SKIN, orbitCount } from './levelConfig';
import { SkinArt } from './skinArt';
import { LevelFx } from './levelFx';
import {
  Aperture,
  CyberHack,
  EmberCorona,
  Embers,
  FrostFx,
  GalaxyCore,
  LavaVeins,
  OrbitLayer,
} from './mascotDeco';

/** Tâm hình vẽ (toạ độ trong viewBox). */
const C = 54;

/** Viền mắt hình hạt hạnh nhân. */
const ALMOND = 'M20 54 Q54 24 88 54 Q54 84 20 54 Z';
/** Viền mắt bậc thang cho skin Khối Pixel. */
const PIXEL_EYE = 'M20 50 H28 V44 H36 V38 H72 V44 H80 V50 H88 V58 H80 V64 H72 V70 H36 V64 H28 V58 H20 Z';

/** Xoay vô hạn quanh tâm, dùng cho vòng hào quang và vệ tinh. */
const spin = (sec: number, from = 0, reverse = false) => (
  <animateTransform
    attributeName="transform"
    type="rotate"
    from={`${from + (reverse ? 360 : 0)} ${C} ${C}`}
    to={`${from + (reverse ? 0 : 360)} ${C} ${C}`}
    dur={`${sec}s`}
    repeatCount="indefinite"
  />
);

/** Sao n cánh quanh tâm C (r: bán kính ngoài, k: tỉ lệ bán kính trong). */
function starPath(n: number, r: number, k: number, rot = -90): string {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = ((rot + (i * 180) / n) * Math.PI) / 180;
    const rr = i % 2 ? r * k : r;
    pts.push(`${(C + Math.cos(a) * rr).toFixed(2)} ${(C + Math.sin(a) * rr).toFixed(2)}`);
  }
  return `M${pts.join(' L')} Z`;
}

/**
 * Lòng mắt (đồng tử) theo skin. Mặc định là quả tạ dọc; skin có hình riêng
 * (vd. Hư Không Nhãn: sao 4 cánh giống sao trên đại kiếm).
 */
function Pupil({ shape, color }: { shape: PupilShape; color: string }) {
  switch (shape) {
    case 'star4':
      return (
        <>
          <path d={starPath(4, 13, 0.24)} fill={color} />
          <circle cx={C} cy={C} r="1.8" fill="#ffffff" />
        </>
      );
    case 'spiral':
      // Thiên hà xoắn ốc: lõi tròn + hai nhánh cong đối xứng.
      return (
        <g fill="none" stroke={color} strokeLinecap="round">
          {[0, 180].map((a) => (
            <path
              key={a}
              d={`M${C + 3} ${C} C${C + 6} ${C - 7} ${C - 4} ${C - 12} ${C - 10} ${C - 6}`}
              strokeWidth="2.6"
              transform={`rotate(${a} ${C} ${C})`}
            />
          ))}
          <circle cx={C} cy={C} r="3.6" fill={color} stroke="none" />
        </g>
      );
    case 'flame':
      return (
        <path
          d={`M${C} 40 C${C + 4} 46 ${C + 8} 50 ${C + 8} 57 A8 8 0 0 1 ${C - 8} 57 C${C - 8} 52 ${C - 5} 50 ${C - 3} 46 C${C - 2} 50 ${C} 51 ${C + 1} 50 C${C + 2} 47 ${C} 43 ${C} 40 Z`}
          fill={color}
        />
      );
    case 'flake':
      return (
        <g stroke={color} strokeWidth="2.6" strokeLinecap="round">
          {[0, 60, 120].map((a) => (
            <line key={a} x1={C} y1={C - 12} x2={C} y2={C + 12} transform={`rotate(${a} ${C} ${C})`} />
          ))}
          <circle cx={C} cy={C} r="3" fill={color} stroke="none" />
        </g>
      );
    case 'bolt':
      return <path d={`M${C + 4} 40 L${C - 7} ${C + 2} H${C - 1} L${C - 4} 68 L${C + 7} ${C - 3} H${C + 1} Z`} fill={color} />;
    case 'cross':
      return (
        <g stroke={color} strokeWidth="2.2" fill="none" strokeLinecap="round">
          <circle cx={C} cy={C} r="7" />
          <path d={`M${C} 40v7M${C} 61v7M40 ${C}h7M61 ${C}h7`} />
          <circle cx={C} cy={C} r="1.8" fill={color} stroke="none" />
        </g>
      );
    default:
      return (
        <g fill={color}>
          <rect x="52.4" y="44" width="3.2" height="20" rx="1" />
          <rect x="46.5" y="41" width="15" height="5" rx="1.6" />
          <rect x="46.5" y="62" width="15" height="5" rx="1.6" />
        </g>
      );
  }
}

interface Props {
  /** Dạng tiến hóa 0..7. */
  stage: number;
  size?: number;
  /** Chỉ hiện bóng đen (dạng chưa mở khoá). */
  silhouette?: boolean;
  /** Tắt chuyển động (icon nhỏ, ảnh "trước khi tiến hóa"). */
  still?: boolean;
  /**
   * Dùng cùng `still`: tắt các vòng xoay (nhẹ máy) nhưng mắt vẫn sống —
   * chớp mắt và con ngươi nhìn theo biến CSS --look-x / --look-y.
   */
  alive?: boolean;
  /** Bỏ nền thân tối: nhìn xuyên thấu (dùng cho xem 360° và hiệu ứng tiến hóa). */
  hollow?: boolean;
  /** Không vẽ vật thể bay/hạt (lớp phụ khi xem 360°, tránh bóng ma đứng yên). */
  bare?: boolean;
}

/**
 * Nhãn Thần: một con mắt ngoài hành tinh. Mỗi dạng tiến hóa thêm chi tiết:
 * 1 hào quang + vành, 2 giáp kim loại + ăng-ten, 3 tinh thể xanh,
 * 4 vành thứ hai + vệ tinh, 5 mắt trên vành, 6 vành dọc + gai, 7 vàng tối thượng.
 */
/** Bong bóng quanh bọt nước: x (% khung), d (cỡ theo khung 200), độ cao nổi k (tỉ lệ khung), nhịp (giây). */
const OCEAN_BUBBLES = [
  { x: 36, d: 7, k: 0.5, dur: 7.2, wob: 2.6, off: 0 },
  { x: 58, d: 10, k: 0.62, dur: 9.4, wob: 3.1, off: 2.4 },
  { x: 47, d: 5, k: 0.42, dur: 6.1, wob: 2.2, off: 4.1 },
  { x: 66, d: 8, k: 0.55, dur: 8.3, wob: 2.9, off: 5.6 },
  { x: 30, d: 11, k: 0.7, dur: 10.6, wob: 3.4, off: 7.2 },
  { x: 52, d: 6, k: 0.46, dur: 6.8, wob: 2.4, off: 1.3 },
  { x: 72, d: 9, k: 0.6, dur: 9.0, wob: 3.0, off: 6.4 },
];

export default function MascotForm({
  stage: rawStage,
  size = 52,
  silhouette = false,
  still = false,
  alive = false,
  hollow = false,
  bare = false,
}: Props) {
  const stage = Math.max(0, Math.min(7, rawStage));
  const skinClass = useContext(SkinContext);
  const id = useId();
  const uid = (name: string) => `${id}-mf-${name}`;
  const paint = (name: string) => `url(#${uid(name)})`;
  const alien = stage >= 3;
  const supreme = stage >= 7;
  const sk = skinClass ? SKIN_PALETTES[skinClass] : undefined;

  // Nhãn Thần Đại Dương: toàn bộ ngoại hình là art SVG của người dùng, mỗi cấp một file.
  // Màn lớn dùng SVG động (animation nằm sẵn trong file); icon nhỏ / ảnh tĩnh dùng
  // ảnh render sẵn để không phải chạy hàng chục animation cùng lúc.
  if (skinClass === OCEAN_SKIN) {
    const live = !still && !silhouette && size >= 90;
    const file = live ? `lv${stage + 1}.svg` : `lv${stage + 1}-poster.webp`;
    const img = (
      <img
        src={`${import.meta.env.BASE_URL}skin-ocean/${file}`}
        width={size}
        height={size}
        alt=""
        aria-hidden="true"
        draggable={false}
        className={`mascot-form ocean-art stage-${stage}${silhouette ? ' silhouette' : ''}${still ? ' still' : ''}${alive ? ' alive' : ''} ${OCEAN_SKIN}`}
      />
    );
    if (!live) return img;
    // Bong bóng nổi lên quanh bọt nước rồi nở ra, vỡ tan (chỉ khi con Nhãn Thần đang "sống").
    return (
      <span className="ocean-wrap" style={{ '--size': `${size}px` } as CSSProperties}>
        {img}
        {OCEAN_BUBBLES.map((b, i) => (
          <span
            key={i}
            className="oa-bubble"
            style={{
              left: `${b.x}%`,
              width: `${(b.d * size) / 200}px`,
              height: `${(b.d * size) / 200}px`,
              animationDuration: `${b.dur}s, ${b.wob}s`,
              animationDelay: `${-b.off}s, ${-b.off / 2}s`,
              '--k': b.k,
            } as CSSProperties}
          />
        ))}
      </span>
    );
  }
  const lidColors = sk?.lid ?? (alien ? ['#84f04a', '#eaffb0', '#22c37a'] : ['#7cf7ff', '#ffffff', '#ff4fd8']);
  const accent = sk?.accent ?? (alien ? '#84f04a' : '#7cf7ff');
  const coreStops = sk?.core ?? [stage >= 4 ? '#ffe6fa' : '#ff9ce6', '#9d4edd', '#12062e'];
  const ringStops = sk?.ring ?? ['#7cf7ff', '#c4b5fd', '#ff4fd8'];
  const auraColor = sk?.aura ?? (supreme ? '#ffc93c' : '#7cf7ff');
  const deco = sk?.deco;
  const pixel = deco === 'pixel';
  const EYE = pixel ? PIXEL_EYE : ALMOND;
  const robot = deco === 'robot';
  /** Hiệu ứng skin chuyển động: khi Nhãn Thần "sống" (không phải ảnh tĩnh). */
  const animate = (!still || alive) && !silhouette;
  /** Hiệu ứng nâng cấp theo lộ trình riêng của skin ở cấp hiện tại. */
  const levelFx = activeFx(skinClass, stage);
  const orbits = orbitCount(skinClass, stage);
  /** Skin được vẽ lại toàn bộ thân (không dùng thân tròn + vạch mặc định). */
  const art = !!deco && ART_SKINS.has(deco);
  const artProps = {
    deco: deco ?? '',
    stage,
    more: moreCount(skinClass, stage),
    animate,
    bare,
    hollow,
    small: size < 90,
    uid,
  };


  return (
  <svg
    viewBox="-36 -38 180 180"
    width={size}
    height={size}
    aria-hidden="true"
    shapeRendering="geometricPrecision"
    className={`mascot-form stage-${stage}${silhouette ? ' silhouette' : ''}${still ? ' still' : ''}${alive ? ' alive' : ''}${skinClass ? ` ${skinClass}` : ''}`}
  >
    <defs>
      <radialGradient id={uid('core')} cx="50%" cy="50%" r="50%">
        <stop offset="0" stopColor={coreStops[0]} />
        <stop offset="0.5" stopColor={coreStops[1]} />
        <stop offset="1" stopColor={coreStops[2]} />
      </radialGradient>
      <linearGradient id={uid('lid')} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor={lidColors[0]} />
        <stop offset="0.5" stopColor={lidColors[1]} />
        <stop offset="1" stopColor={lidColors[2]} />
      </linearGradient>
      <linearGradient id={uid('ring')} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor={ringStops[0]} />
        <stop offset="0.5" stopColor={ringStops[1]} />
        <stop offset="1" stopColor={ringStops[2]} />
      </linearGradient>
      <linearGradient id={uid('gold')} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fff1b8" />
        <stop offset="0.5" stopColor="#ffc93c" />
        <stop offset="1" stopColor="#c27a12" />
      </linearGradient>
      <linearGradient id={uid('metal')} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={sk ? sk.ring[1] : '#eef0ff'} />
        <stop offset="1" stopColor={sk ? sk.core[2] : '#4a4592'} />
      </linearGradient>
      <linearGradient id={uid('crystal')} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={sk ? sk.lid[1] : '#eaffb0'} />
        <stop offset="1" stopColor={sk ? sk.lid[0] : '#1f8a4c'} />
      </linearGradient>
      <radialGradient id={uid('aura')} cx="50%" cy="50%" r="50%">
        <stop offset="0" stopColor={auraColor} stopOpacity={sk ? 0.6 : 0.45} />
        <stop offset="1" stopColor={auraColor} stopOpacity="0" />
      </radialGradient>
      <linearGradient id={uid('flame')} x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" stopColor="#fff3b0" />
        <stop offset="0.45" stopColor="#ff7a1a" />
        <stop offset="1" stopColor="#ff2d00" stopOpacity="0" />
      </linearGradient>
      <linearGradient id={uid('ice')} x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" stopColor="#5aa8ff" />
        <stop offset="0.6" stopColor="#c9f6ff" />
        <stop offset="1" stopColor="#ffffff" />
      </linearGradient>
      <linearGradient id={uid('disk')} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#22e5ff" stopOpacity="0" />
        <stop offset="0.3" stopColor="#ff4fd8" />
        <stop offset="0.5" stopColor="#fff" />
        <stop offset="0.7" stopColor="#8b5cf6" />
        <stop offset="1" stopColor="#22e5ff" stopOpacity="0" />
      </linearGradient>
      <clipPath id={uid('al')}>
        <path d={EYE} />
      </clipPath>
    </defs>
    <g className="mf-body">
      {(stage >= 1 || sk) && (
        <circle cx={C} cy={C} r={60 + stage * 3} fill={paint('aura')}>
          {animate && stage >= 1 && (
            <animate attributeName="opacity" values="0.7;1;0.7" dur="3.2s" repeatCount="indefinite" />
          )}
        </circle>
      )}
      {deco === 'flame' && <EmberCorona animate={animate} uid={uid} />}
      {deco && <SkinArt {...artProps} part="back" />}
      {/* Hiệu ứng nâng cấp phía sau (cánh, kiếm, tia…) vẽ sau nhật hoa/gai để không bị chìm. */}
      <LevelFx specs={levelFx} part="back" animate={animate} bare={bare} />
      {sk?.deco === 'void' && (
        <ellipse
          className="mf-disk"
          cx={C}
          cy={C}
          rx="82"
          ry="15"
          fill="none"
          stroke={paint('disk')}
          strokeWidth="5"
          transform={`rotate(-16 ${C} ${C})`}
        />
      )}
      {sk?.deco === 'ice' &&
        Array.from({ length: 8 }, (_, t) => (
          <path
            key={t}
            d={t % 2 ? `M${C} -10 L59 4 L${C} 8 L49 4 Z` : `M${C} -24 L60 2 L${C} 8 L48 2 Z`}
            fill={paint('ice')}
            stroke="#e6fbff"
            strokeWidth="0.8"
            opacity="0.95"
            transform={`rotate(${t * 45} ${C} ${C})`}
          />
        ))}
      {deco === 'galaxy' && (
        <OrbitLayer kind={deco} part="back" animate={animate} bare={bare} uid={uid} count={orbits} />
      )}
      {art ? (
        <SkinArt {...artProps} part="body" />
      ) : pixel ? (
        <rect x="4" y="4" width="100" height="100" rx="3" fill={hollow ? 'none' : sk?.body} stroke={accent} strokeOpacity="0.6" strokeWidth="3" />
      ) : robot ? (
        <rect x="2" y="6" width="104" height="96" rx="22" fill={hollow ? 'none' : sk?.body} stroke="#94a3b8" strokeWidth="3" />
      ) : (
        <circle
          cx={C}
          cy={C}
          r="52"
          fill={hollow ? 'none' : (sk?.body ?? '#0b0620')}
          stroke={accent}
          strokeOpacity="0.45"
          strokeWidth="2"
        />
      )}
      {deco && !hollow && <SkinArt {...artProps} part="bodyfx" />}
      {deco === 'flame' && <LavaVeins animate={animate} />}
      {deco === 'galaxy' && <GalaxyCore animate={animate} uid={uid} />}
      {!art && (
      <g
        stroke={accent}
        strokeOpacity="0.6"
        strokeWidth="3"
        strokeLinecap="round"
      >
        {!still && spin(24)}
        {Array.from({ length: 12 }, (_, t) =>
          pixel ? (
            <rect key={t} x={C - 2} y="12" width="4" height="6" fill={accent} stroke="none" transform={`rotate(${t * 90} ${C} ${C}) translate(${(t % 3) * 22 - 22} 0)`} />
          ) : (
            <line
              key={t}
              x1={C}
              y1="12"
              x2={C}
              y2="20"
              transform={`rotate(${t * 30} ${C} ${C})`}
            />
          ),
        )}
      </g>
      )}
      <g className="mf-lids">
        <path d={EYE} fill={hollow ? 'rgba(5,2,12,0.5)' : '#05020c'} />
        <g clipPath={paint('al')}>
          <g className="mf-iris">
            {pixel ? (
              <rect x={C - 16} y={C - 16} width="32" height="32" fill={paint('core')} />
            ) : (
              <circle cx={C} cy={C} r="17" fill={paint('core')} />
            )}
            {stage >= 4 &&
              [0, 90, 180, 270].map((e) => (
                <path
                  key={e}
                  d="M54 54 C57 48 64 47 67 51"
                  fill="none"
                  stroke={accent}
                  strokeOpacity="0.8"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  transform={`rotate(${e} ${C} ${C})`}
                />
              ))}
            {robot && <Aperture animate={animate} />}
            {!robot && <Pupil shape={sk?.pupil ?? 'dumbbell'} color={sk?.slit ?? '#05020c'} />}
          </g>
        </g>
        <path d={EYE} fill="none" stroke={paint('lid')} strokeWidth="5" strokeLinejoin={pixel ? 'miter' : 'round'} />
      </g>
      {deco === 'cyber' && <CyberHack animate={animate} bare={bare || size < 90} uid={uid} />}
      {deco === 'cyber' && (
        <g>
          <rect x="12" y="41" width="84" height="26" rx="5" fill="#ff2d55" fillOpacity="0.12" stroke="#ff2d55" strokeWidth="2" />
          <rect className="mf-scan" x="14" y="43" width="6" height="22" fill="#ffd0dc" opacity="0.7" />
        </g>
      )}
      {pixel &&
        [
          [-14, 6],
          [116, 10],
          [-10, 96],
          [112, 100],
          [50, -26],
        ].map(([x, y], i) => (
          <g key={i} className="mf-voxel" style={{ animationDelay: `${i * -0.6}s` }}>
            <rect x={x} y={y} width="12" height="12" fill={i % 2 ? '#a3e635' : '#38bdf8'} />
            <rect x={x} y={y} width="12" height="4" fill="#ffffff" opacity="0.35" />
            <rect x={x + 8} y={y} width="4" height="12" fill="#000" opacity="0.25" />
          </g>
        ))}
      {deco && <SkinArt {...artProps} part="front" />}
      <LevelFx specs={levelFx} part="front" animate={animate} bare={bare} />
      {deco === 'galaxy' && (
        <OrbitLayer kind={deco} part="front" animate={animate} bare={bare} uid={uid} count={orbits} />
      )}
      {deco === 'ice' && <FrostFx animate={animate} bare={bare} uid={uid} />}
      {deco === 'flame' && <Embers animate={animate} bare={bare} />}
    </g>
  </svg>
  );
}
