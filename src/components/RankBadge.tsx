import { useId, type CSSProperties } from 'react';
import { RANK_PALETTES } from './rankPalette';

interface Props {
  rank: number;
  size?: number;
  dim?: boolean;
  className?: string;
}

/*
 * Star Vector Mk II — phi thuyền robot trên khung huy hiệu, tiến hóa theo rank.
 * Khung:  0 vòng hở · 1 lục giác mảnh · 2 lục giác đặc · 3 lục giác + giá đỡ
 *         4 bát giác pha lê · 5 cổng tròn · 6 cổng tròn + gai · 7 cổng + vương miện + cánh
 * Tàu:    1 lửa · 2 vây · 3 visor robot + ăng-ten · 4 lõi pha lê · 5 lửa kép + mạch · 6 cánh phụ
 * Chevron dưới đáy = số bậc (Đồng 1 → Chiến Tướng 8).
 */

const HULL_L = 'M128 52 L128 152 L76 178 Z';
const HULL_R = 'M128 52 L180 178 L128 152 Z';
const HULL = 'M128 52 L180 178 L128 152 L76 178 Z';

function poly(n: number, r: number, rot: number) {
  const pts = Array.from({ length: n }, (_, i) => {
    const a = ((rot + (360 / n) * i) * Math.PI) / 180;
    return `${(128 + r * Math.cos(a)).toFixed(1)} ${(124 + r * Math.sin(a)).toFixed(1)}`;
  });
  return `M${pts.join(' L')} Z`;
}

function sparkle(cx: number, cy: number, r: number) {
  const k = r * 0.28;
  return `M${cx} ${cy - r} L${cx + k} ${cy - k} L${cx + r} ${cy} L${cx + k} ${cy + k} L${cx} ${cy + r} L${cx - k} ${cy + k} L${cx - r} ${cy} L${cx - k} ${cy - k} Z`;
}

const HEX = poly(6, 100, -90);
const OCT = poly(8, 102, -112.5);

export default function RankBadge({ rank, size = 96, dim = false, className }: Props) {
  const uid = useId();
  const r = Math.max(0, Math.min(7, rank));
  const p = RANK_PALETTES[r];
  const id = (s: string) => `${uid}-${s}`;
  const url = (s: string) => `url(#${id(s)})`;

  const chevrons = Array.from({ length: r + 1 }, (_, i) => {
    const cx = 128 + (i - r / 2) * 13;
    return <path key={i} d={`M${cx - 5} 250 L${cx} 243 L${cx + 5} 250`} />;
  });

  /* ---- Hiệu ứng theo từng bậc (rank 0 → 7) ----
   * 0 Đồng: cát bụi bay · 1 Bạc: tia lấp lánh
   * 2 Vàng: hào quang lan toả · 3 Bạch Kim: vòng xoay lục giác
   * 4 Kim Cương: xung điện · 5 Tinh Anh: hạt quỹ đạo
   * 6 Cao Thủ: gai phát sáng · 7 Chiến Tướng: cánh lửa + sao
   */
  const fx = () => {
    const tint = p.core;

    if (r === 0) {
      // bụi cát bay lên chậm
      return (
        <g className="fx-dust" fill={tint} opacity="0.7">
          {Array.from({ length: 7 }, (_, i) => (
            <circle
              key={i}
              cx={[84, 104, 128, 152, 172, 116, 140][i]}
              cy={[190, 176, 200, 178, 192, 164, 168][i]}
              r={i % 2 ? 2.2 : 1.5}
              style={{ animationDelay: `${i * 0.55}s` }}
            />
          ))}
        </g>
      );
    }

    if (r === 1) {
      // tia sao lấp lánh quanh khung
      return (
        <g className="fx-sparkle" fill="#fff">
          {[
            [70, 96, 9],
            [190, 110, 7],
            [128, 26, 6],
          ].map(([x, y, rad], i) => (
            <path
              key={i}
              d={sparkle(x, y, rad)}
              style={{ animationDelay: `${i * 0.8}s` }}
            />
          ))}
        </g>
      );
    }

    if (r === 2) {
      // hào quang lan ra rồi mờ dần
      return (
        <g className="fx-halo" fill="none" stroke={tint} strokeWidth="2">
          <path d={HEX} className="halo-a" />
          <path d={HEX} className="halo-b" />
        </g>
      );
    }

    if (r === 3) {
      // vòng lục giác xoay + chấm chạy
      return (
        <g className="fx-orbit">
          <path d={poly(6, 112, -90)} fill="none" stroke={tint} strokeWidth="1.5" opacity="0.5" strokeDasharray="14 10" />
          <circle cx="128" cy="12" r="3.5" fill={tint} />
          <circle cx="128" cy="236" r="2.5" fill={tint} opacity="0.7" />
        </g>
      );
    }

    if (r === 4) {
      // vòng pha lê xoay ngược + xung điện
      return (
        <g>
          <g className="fx-orbit-rev">
            <path d={OCT} fill="none" stroke={tint} strokeWidth="1.6" opacity="0.55" strokeDasharray="22 12" />
            <circle cx="128" cy="22" r="3" fill="#fff" />
          </g>
          <g className="fx-pulse" fill="none" stroke={tint} strokeWidth="2.5">
            <path d={OCT} />
          </g>
        </g>
      );
    }

    if (r === 5) {
      // hạt bay theo quỹ đạo tròn
      return (
        <g className="fx-particles" fill={tint}>
          {Array.from({ length: 6 }, (_, i) => (
            <circle
              key={i}
              cx={128 + 104 * Math.cos((i * 60 * Math.PI) / 180)}
              cy={124 + 104 * Math.sin((i * 60 * Math.PI) / 180)}
              r={2.4}
              style={{ animationDelay: `${i * 0.35}s` }}
            />
          ))}
        </g>
      );
    }

    if (r === 6) {
      // gai phát sáng nhịp tim
      return (
        <g className="fx-thorns" fill="none" stroke={tint} strokeWidth="2">
          {Array.from({ length: 12 }, (_, i) => (
            <path
              key={i}
              d="M128 14 L134 30 L122 30 Z"
              transform={`rotate(${i * 30 + 15} 128 124)`}
              style={{ animationDelay: `${i * 0.12}s` }}
            />
          ))}
        </g>
      );
    }

    // r === 7: cánh lửa + sao nhấp nháy
    return (
      <g>
        <g className="fx-wings" stroke={tint} strokeWidth="3" strokeLinecap="round" fill="none">
          <path d="M30 108 L2 92 L14 124" />
          <path d="M226 108 L254 92 L242 124" />
        </g>
        <g className="fx-stars" fill="#fff">
          {[
            [52, 60, 7],
            [204, 62, 6],
            [128, 8, 8],
            [76, 226, 5],
            [180, 226, 5],
          ].map(([x, y, rad], i) => (
            <path key={i} d={sparkle(x, y, rad)} style={{ animationDelay: `${i * 0.5}s` }} />
          ))}
        </g>
      </g>
    );
  };

  const frame = () => {
    if (r === 0) {
      return (
        <g fill="none" stroke={url('metal')} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M46 152 L128 30 L210 152" opacity="0.85" />
          <path d="M62 196 L128 96 L194 196" opacity="0.5" />
        </g>
      );
    }
    if (r <= 3) {
      return (
        <g>
          {r === 3 && (
            <g fill={url('metal')} stroke={p.light} strokeWidth="2" strokeLinejoin="round">
              <path d="M30 96 L10 84 L10 168 L30 156 Z" />
              <path d="M226 96 L246 84 L246 168 L226 156 Z" />
            </g>
          )}
          <path
            d={HEX}
            fill={r >= 2 ? url('plate') : 'none'}
            stroke={url('metal')}
            strokeWidth={r === 1 ? 5 : 8}
            strokeLinejoin="round"
          />
          {r >= 2 && <path d={poly(6, 88, -90)} fill="none" stroke={p.light} strokeOpacity="0.35" strokeWidth="1.5" />}
        </g>
      );
    }
    if (r === 4) {
      return (
        <g>
          <path d={OCT} fill={url('plate')} stroke={url('metal')} strokeWidth="8" strokeLinejoin="round" />
          <g stroke={p.light} strokeOpacity="0.35" strokeWidth="1.5">
            <path d="M128 22 L128 52 M128 196 L128 226 M26 124 L56 124 M200 124 L230 124" />
          </g>
          {[0, 90, 180, 270].map((a) => (
            <path
              key={a}
              d="M128 14 L136 24 L128 34 L120 24 Z"
              transform={`rotate(${a} 128 124)`}
              fill={p.core}
              stroke="#fff"
              strokeWidth="1.2"
            />
          ))}
        </g>
      );
    }
    // 5–7: cổng tròn
    return (
      <g>
        {r === 7 && (
          <g fill={url('metal')} stroke={p.light} strokeWidth="2" strokeLinejoin="round">
            <path d="M34 112 L2 96 L14 128 L2 150 L38 146 Z" />
            <path d="M222 112 L254 96 L242 128 L254 150 L218 146 Z" />
          </g>
        )}
        {r >= 6 &&
          Array.from({ length: 12 }, (_, i) => (
            <path
              key={i}
              d="M128 6 L135 22 L121 22 Z"
              transform={`rotate(${i * 30 + 15} 128 124)`}
              fill={url('metal')}
            />
          ))}
        <circle cx="128" cy="124" r="100" fill={url('plate')} stroke={url('metal')} strokeWidth="8" />
        <circle
          cx="128"
          cy="124"
          r="88"
          fill="none"
          stroke={p.core}
          strokeOpacity="0.55"
          strokeWidth="2"
          strokeDasharray={r === 5 ? '4 6' : '18 6'}
          className="rank-orbit"
        />
        {r === 7 && (
          <g>
            <path
              d="M100 34 L106 10 L118 26 L128 4 L138 26 L150 10 L156 34 Z"
              fill={url('metal')}
              stroke={p.light}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle cx="128" cy="22" r="4" fill={p.core} />
          </g>
        )}
      </g>
    );
  };

  return (
    <svg
      viewBox="0 0 256 256"
      width={size}
      height={size}
      role="img"
      aria-label={`Rank ${p.name}`}
      className={`rank-svg rank-r${r}${className ? ` ${className}` : ''}`}
      data-rank={r}
      style={
        {
          '--rank-glow': p.glow,
          ...(dim ? { filter: 'grayscale(0.6) brightness(0.5)', opacity: 0.75 } : null),
        } as CSSProperties
      }
    >
      <defs>
        <filter id={id('glow')} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3.2" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <linearGradient id={id('metal')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={p.light} />
          <stop offset="0.45" stopColor={p.main} />
          <stop offset="1" stopColor={p.dark} />
        </linearGradient>
        <linearGradient id={id('hl')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.light} />
          <stop offset="1" stopColor={p.main} />
        </linearGradient>
        <linearGradient id={id('hr')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.main} />
          <stop offset="1" stopColor={p.dark} />
        </linearGradient>
        <radialGradient id={id('plate')} cx="0.5" cy="0.4" r="0.6">
          <stop offset="0" stopColor={p.coreDark} />
          <stop offset="1" stopColor="#0b0712" />
        </radialGradient>
        <linearGradient id={id('flame')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.35" stopColor={p.core} />
          <stop offset="1" stopColor={p.glow} stopOpacity="0" />
        </linearGradient>
        <radialGradient id={id('aura')} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0.6" stopColor={p.glow} stopOpacity="0" />
          <stop offset="1" stopColor={p.glow} stopOpacity="0.5" />
        </radialGradient>
        <clipPath id={id('clip')}>
          <path d={HULL} />
        </clipPath>
      </defs>

      {r >= 5 && <circle cx="128" cy="124" r="128" fill={url('aura')} />}

      {frame()}

      {/* Sao nền */}
      {r >= 5 && (
        <g fill="#ffffff" opacity="0.9">
          <path d={sparkle(76, 70, 6)} />
          <path d={sparkle(184, 80, 4)} />
          <path d={sparkle(170, 176, 3)} />
        </g>
      )}

      {/* Lửa đẩy */}
      {r >= 1 && r <= 4 && (
        <path
          className="rank-flame"
          d={r >= 3 ? 'M112 176 L128 232 L144 176 L128 188 Z' : 'M116 178 L128 220 L140 178 L128 188 Z'}
          fill={url('flame')}
        />
      )}
      {r >= 5 && (
        <g className="rank-flame" fill={url('flame')}>
          <path d="M96 180 L106 234 L120 178 L106 188 Z" />
          <path d="M136 178 L150 234 L160 180 L150 188 Z" />
        </g>
      )}

      {/* Cánh phụ */}
      {r >= 6 && (
        <g fill={p.dark} stroke={p.light} strokeWidth="2" strokeLinejoin="round">
          <path d="M86 122 L44 148 L70 160 Z" />
          <path d="M170 122 L212 148 L186 160 Z" />
        </g>
      )}

      {/* Vây */}
      {r >= 2 && (
        <g stroke={p.light} strokeWidth="2" strokeLinejoin="round">
          <path d="M62 132 L50 190 L76 180 Z" fill={url('hl')} />
          <path d="M194 132 L206 190 L180 180 Z" fill={url('hr')} />
        </g>
      )}

      {/* Ăng-ten */}
      {r >= 3 && r < 7 && (
        <g>
          <path d="M128 54 V34" stroke={p.light} strokeWidth="4" strokeLinecap="round" />
          <circle cx="128" cy="30" r="5.5" fill={p.core} stroke="#fff" strokeWidth="1.5" />
        </g>
      )}

      {/* Hiệu ứng riêng của từng bậc, vẽ dưới khung */}
      {!dim && fx()}

      {/* Thân 2 mặt */}
      <path d={HULL_L} fill={url('hl')} />
      <path d={HULL_R} fill={url('hr')} />
      <g clipPath={url('clip')}>
        {r >= 2 &&
          Array.from({ length: Math.min(3, r - 1) }, (_, i) => {
            const y = 166 - i * 11;
            return (
              <g key={i} stroke={p.light} strokeWidth="4" strokeLinecap="round" opacity="0.8">
                <path d={`M${88 + i * 4} ${y + 3} L${104 + i * 4} ${y - 4}`} />
                <path d={`M${168 - i * 4} ${y + 3} L${152 - i * 4} ${y - 4}`} />
              </g>
            );
          })}
        {r >= 5 && (
          <g fill="none" stroke={p.core} strokeWidth="2.2" opacity="0.85">
            <path d="M128 138 V150 L104 162 H94 M128 150 L152 162 H162" />
          </g>
        )}
        <path className="rank-shine" d="M60 120 L120 50 L150 50 L90 120 Z" fill="#ffffff" opacity="0.18" />
      </g>
      <path d={HULL} fill="none" stroke={p.light} strokeWidth="2.5" strokeLinejoin="round" />

      {/* Đèn đầu cánh */}
      {r >= 1 && (
        <g fill={p.core} stroke="#fff" strokeWidth="1.2">
          <circle cx="82" cy="172" r="4" />
          <circle cx="174" cy="172" r="4" />
        </g>
      )}

      {/* Buồng lái / visor robot */}
      {r >= 3 ? (
        <g>
          <rect x="110" y="114" width="36" height="16" rx="8" fill="#0b0712" stroke={p.core} strokeWidth="2.5" />
          <circle cx="119" cy="122" r="3.8" fill={p.core} />
          <circle cx="137" cy="122" r="3.8" fill={p.core} />
        </g>
      ) : (
        <path d="M128 96 L140 126 L128 136 L116 126 Z" fill={p.core} stroke={p.light} strokeWidth="2" />
      )}

      {/* Lõi pha lê */}
      {r >= 4 && <path d="M128 76 L136 89 L128 102 L120 89 Z" fill={p.core} stroke="#fff" strokeWidth="1.5" />}

      {/* Chevron bậc */}
      <g fill="none" stroke={r >= 5 ? p.core : p.light} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        {chevrons}
      </g>
    </svg>
  );
}
