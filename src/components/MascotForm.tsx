import { useId, type ReactNode } from 'react';

/** Tâm hình vẽ (toạ độ trong viewBox). */
const C = 54;
/** Viền mắt hình hạt hạnh nhân. */
const ALMOND = 'M20 54 Q54 24 88 54 Q54 84 20 54 Z';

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

/** Một con mắt nhỏ gắn trên vành quỹ đạo. */
function smallEye(x: number, y: number, key: string, stroke: string, fill: string, scale = 1) {
  const w = 10 * scale;
  const h = 7 * scale;
  return (
    <g key={key}>
      <path
        d={`M${x - w} ${y} Q${x} ${y - h} ${x + w} ${y} Q${x} ${y + h} ${x - w} ${y} Z`}
        fill="#05020c"
        stroke={stroke}
        strokeWidth={2 * scale}
      />
      <circle cx={x} cy={y} r={3.2 * scale} fill={fill} />
    </g>
  );
}

interface Ring {
  tilt: number;
  rx: number;
  ry: number;
  eyes?: number;
}

/**
 * Nửa vành quỹ đạo (sau hoặc trước thân) — vẽ hai nửa tách nhau để vành
 * trông như vòng quanh con mắt chính.
 */
function ringHalf(
  ring: Ring & { stroke: string; width: number; part: 'back' | 'front'; lid: string; core: string; k: string },
): ReactNode {
  const { tilt, rx, ry, stroke, width, part, eyes = 0, lid, core, k } = ring;
  const d =
    part === 'back'
      ? `M${C - rx} ${C} A${rx} ${ry} 0 0 1 ${C + rx} ${C}`
      : `M${C - rx} ${C} A${rx} ${ry} 0 0 0 ${C + rx} ${C}`;
  const eyeNodes: ReactNode[] = [];
  if (part === 'front' && eyes > 0) {
    for (let i = 0; i < eyes; i++) {
      const a = eyes === 1 ? Math.PI * 0.1 : Math.PI * (0.1 + (0.8 * i) / (eyes - 1));
      eyeNodes.push(smallEye(C + Math.cos(a) * rx, C + Math.sin(a) * ry, `${k}-e${i}`, lid, core, 1.3));
    }
  }
  return (
    <g key={`${k}-${part}`} transform={`rotate(${tilt} ${C} ${C})`}>
      <path
        d={d}
        fill="none"
        stroke={stroke}
        strokeWidth={width}
        strokeLinecap="round"
        opacity={part === 'back' ? 0.55 : 1}
      />
      {eyeNodes}
    </g>
  );
}

interface Props {
  /** Dạng tiến hóa 0..7. */
  stage: number;
  size?: number;
  /** Chỉ hiện bóng đen (dạng chưa mở khoá). */
  silhouette?: boolean;
  /** Tắt chuyển động (icon nhỏ, ảnh "trước khi tiến hóa"). */
  still?: boolean;
}

/**
 * Nhãn Thần: một con mắt ngoài hành tinh. Mỗi dạng tiến hóa thêm chi tiết:
 * 1 hào quang + vành, 2 giáp kim loại + ăng-ten, 3 tinh thể xanh,
 * 4 vành thứ hai + vệ tinh, 5 mắt trên vành, 6 vành dọc + gai, 7 vàng tối thượng.
 */
export default function MascotForm({ stage: rawStage, size = 52, silhouette = false, still = false }: Props) {
  const stage = Math.max(0, Math.min(7, rawStage));
  const id = useId();
  const uid = (name: string) => `${id}-mf-${name}`;
  const paint = (name: string) => `url(#${uid(name)})`;
  const alien = stage >= 3;
  const supreme = stage >= 7;
  const lidColors = alien ? ['#84f04a', '#eaffb0', '#22c37a'] : ['#7cf7ff', '#ffffff', '#ff4fd8'];
  const ringStroke = paint(supreme ? 'gold' : 'ring');

  const ringsList: Ring[] = [];
  if (stage >= 1) ringsList.push({ tilt: -22, rx: 72, ry: 20, eyes: stage >= 5 ? 2 : 0 });
  if (stage >= 4) ringsList.push({ tilt: 28, rx: 70, ry: 18, eyes: +(stage >= 5) });
  if (stage >= 6) ringsList.push({ tilt: 90, rx: 68, ry: 16, eyes: 2 });
  const rings = (part: 'back' | 'front') =>
    ringsList.map((r, i) =>
      ringHalf({
        ...r,
        stroke: ringStroke,
        width: 3.4 - i * 0.4,
        part,
        lid: paint('lid'),
        core: paint('core'),
        k: `r${i}`,
      }),
    );

  return (
  <svg
    viewBox="-36 -38 180 180"
    width={size}
    height={size}
    aria-hidden="true"
    className={`mascot-form stage-${stage}${silhouette ? ' silhouette' : ''}${still ? ' still' : ''}`}
  >
    <defs>
      <radialGradient id={uid('core')} cx="50%" cy="50%" r="50%">
        <stop offset="0" stopColor={stage >= 4 ? '#ffe6fa' : '#ff9ce6'} />
        <stop offset="0.5" stopColor="#9d4edd" />
        <stop offset="1" stopColor="#12062e" />
      </radialGradient>
      <linearGradient id={uid('lid')} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor={lidColors[0]} />
        <stop offset="0.5" stopColor={lidColors[1]} />
        <stop offset="1" stopColor={lidColors[2]} />
      </linearGradient>
      <linearGradient id={uid('ring')} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#7cf7ff" />
        <stop offset="0.5" stopColor="#c4b5fd" />
        <stop offset="1" stopColor="#ff4fd8" />
      </linearGradient>
      <linearGradient id={uid('gold')} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fff1b8" />
        <stop offset="0.5" stopColor="#ffc93c" />
        <stop offset="1" stopColor="#c27a12" />
      </linearGradient>
      <linearGradient id={uid('metal')} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#eef0ff" />
        <stop offset="1" stopColor="#4a4592" />
      </linearGradient>
      <linearGradient id={uid('crystal')} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#eaffb0" />
        <stop offset="1" stopColor="#1f8a4c" />
      </linearGradient>
      <radialGradient id={uid('aura')} cx="50%" cy="50%" r="50%">
        <stop
          offset="0"
          stopColor={supreme ? '#ffc93c' : '#7cf7ff'}
          stopOpacity="0.45"
        />
        <stop
          offset="1"
          stopColor={supreme ? '#ffc93c' : '#7cf7ff'}
          stopOpacity="0"
        />
      </radialGradient>
      <clipPath id={uid('al')}>
        <path d={ALMOND} />
      </clipPath>
    </defs>
    <g className="mf-body">
      {stage >= 1 && <circle cx={C} cy={C} r={60 + stage * 3} fill={paint('aura')} />}
      {stage >= 6 && (
        <g fill={paint(supreme ? 'gold' : 'ring')} opacity="0.85">
          {!still && spin(40)}
          {Array.from({ length: 8 }, (_, t) => (
            <path
              key={size}
              d={`M${C} -30 L60 4 L${C} 12 L48 4 Z`}
              transform={`rotate(${t * 45 + 22.5} ${C} ${C})`}
            />
          ))}
        </g>
      )}
      {stage >= 7 && (
        <g>
          {!still && spin(30, 0, true)}
          <circle
            cx={C}
            cy={C}
            r="80"
            fill="none"
            stroke={paint('gold')}
            strokeWidth="2.5"
            strokeDasharray="3 7"
          />
        </g>
      )}
      {stage >= 3 &&
        [45, 135, 225, 315].map((e) => (
          <path
            key={e}
            d={`M${C} -14 L61 2 L${C} 10 L47 2 Z`}
            fill={paint('crystal')}
            stroke="#0f4d32"
            strokeWidth="1.2"
            transform={`rotate(${e} ${C} ${C})`}
          />
        ))}
      {stage >= 2 &&
        [-1, 1].map((e) => (
          <g key={e}>
            <rect
              x={e < 0 ? -6 : 98}
              y="42"
              width="16"
              height="24"
              rx="4"
              fill={paint('metal')}
              stroke="#2a2466"
              strokeWidth="1.4"
            />
            <rect
              className="mf-blink"
              x={e < 0 ? -2 : 102}
              y="48"
              width="8"
              height="12"
              rx="2"
              fill={alien ? '#84f04a' : '#7cf7ff'}
            />
          </g>
        ))}
      {rings('back')}
      <circle
        cx={C}
        cy={C}
        r="52"
        fill="#0b0620"
        stroke={alien ? '#84f04a' : '#7cf7ff'}
        strokeOpacity="0.45"
        strokeWidth="2"
      />
      {stage >= 2 && (
        <g>
          <circle
            cx={C}
            cy={C}
            r="52"
            fill="none"
            stroke={paint(supreme ? 'gold' : 'metal')}
            strokeWidth="7"
            strokeDasharray="22 6"
          />
          {[45, 135, 225, 315].map((e) => (
            <circle
              key={e}
              cx={C}
              cy="4"
              r="3"
              fill="#c4b5fd"
              stroke="#2a2466"
              strokeWidth="1"
              transform={`rotate(${e} ${C} ${C})`}
            />
          ))}
        </g>
      )}
      <g
        stroke={alien ? '#84f04a' : '#7cf7ff'}
        strokeOpacity="0.6"
        strokeWidth="3"
        strokeLinecap="round"
      >
        {!still && spin(24)}
        {Array.from({ length: 12 }, (_, t) => (
          <line
            key={size}
            x1={C}
            y1="12"
            x2={C}
            y2="20"
            transform={`rotate(${t * 30} ${C} ${C})`}
          />
        ))}
      </g>
      <g className="mf-lids">
        <path d={ALMOND} fill="#05020c" />
        <g clipPath={paint('al')}>
          <g className="mf-iris">
            <circle cx={C} cy={C} r="17" fill={paint('core')} />
            {stage >= 4 &&
              [0, 90, 180, 270].map((e) => (
                <path
                  key={e}
                  d="M54 54 C57 48 64 47 67 51"
                  fill="none"
                  stroke="#7cf7ff"
                  strokeOpacity="0.8"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  transform={`rotate(${e} ${C} ${C})`}
                />
              ))}
            <rect
              x="52.4"
              y="44"
              width="3.2"
              height="20"
              rx="1"
              fill="#05020c"
            />
            <rect
              x="46.5"
              y="41"
              width="15"
              height="5"
              rx="1.6"
              fill="#05020c"
            />
            <rect
              x="46.5"
              y="62"
              width="15"
              height="5"
              rx="1.6"
              fill="#05020c"
            />
          </g>
        </g>
        <path d={ALMOND} fill="none" stroke={paint('lid')} strokeWidth="5" />
      </g>
      {rings('front')}
      {stage >= 1 && (
        <g
          className="mf-sparks"
          fill="none"
          stroke="#fff6a3"
          strokeWidth="2"
          strokeLinejoin="round"
        >
          <path d="M2 18 L8 24 L4 26 L10 32" />
          <path d="M106 80 L100 86 L104 88 L98 94" />
        </g>
      )}
      {stage >= 4 && (
        <g>
          {!still && spin(10)}
          <circle
            cx={128}
            cy={C}
            r="6"
            fill="#ffd6f6"
            stroke="#b04dff"
            strokeWidth="1.4"
          />
        </g>
      )}
      {stage >= 2 && (
        <g>
          <line
            x1={C}
            y1="2"
            x2={C}
            y2="-16"
            stroke={alien ? '#84f04a' : '#c4b5fd'}
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle
            className="mf-blink"
            cx={C}
            cy="-19"
            r="4.5"
            fill={alien ? '#eaffb0' : '#ff7a1a'}
          />
        </g>
      )}
      {stage >= 7 && (
        <g className="mf-particles" fill="#fff6a3">
          {[
            [-16, 6],
            [124, 12],
            [-12, 100],
            [120, 104],
            [14, -26],
            [94, -24],
          ].map(([e, t], n) => (
            <path
              key={n}
              d={`M${e} ${t - 5} L${e + 1.4} ${t - 1.4} L${e + 5} ${t} L${e + 1.4} ${t + 1.4} L${e} ${t + 5} L${e - 1.4} ${t + 1.4} L${e - 5} ${t} L${e - 1.4} ${t - 1.4} Z`}
              style={{ animationDelay: `${n * 0.35}s` }}
            />
          ))}
        </g>
      )}
    </g>
  </svg>
  );
}
