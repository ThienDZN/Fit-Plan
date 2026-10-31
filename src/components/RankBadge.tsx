import { useId } from 'react';
import { RANK_PALETTES } from './rankPalette';

interface Props {
  rank: number;
  size?: number;
  dim?: boolean;
  className?: string;
}

const SHIELD = 'M60 6 L106 30 V90 L60 114 L14 90 V30 Z';

export default function RankBadge({ rank, size = 96, dim = false, className }: Props) {
  const uid = useId();
  const r = Math.max(0, Math.min(7, rank));
  const p = RANK_PALETTES[r];
  const id = (s: string) => `${uid}-${s}`;

  const chevrons = Array.from({ length: r + 1 }, (_, i) => {
    const cx = 60 + (i - r / 2) * 15;
    return (
      <path
        key={i}
        d={`M${cx - 6} 104 L${cx} 96 L${cx + 6} 104`}
        fill="none"
        stroke={p.light}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    );
  });

  const renderCore = () => {
    if (r <= 2) {
      return (
        <path
          d="M60 28 L84 41 V79 L60 92 L36 79 V41 Z"
          fill={`url(#${id('core')})`}
          stroke={p.light}
          strokeWidth="1.5"
          opacity="0.95"
        />
      );
    }
    if (r === 3 || r === 4) {
      return (
        <g>
          <path d="M60 26 L90 60 L60 94 L30 60 Z" fill={`url(#${id('core')})`} stroke={p.light} strokeWidth="1.5" />
          <path d="M60 26 L60 94 M30 60 L90 60" stroke={p.light} strokeOpacity="0.6" strokeWidth="1" />
        </g>
      );
    }
    if (r === 5) {
      return (
        <g>
          <ellipse cx="60" cy="60" rx="26" ry="18" fill={`url(#${id('core')})`} stroke={p.light} strokeWidth="1.5" />
          <ellipse cx="60" cy="60" rx="9" ry="16" fill={p.coreDark} />
          <circle cx="60" cy="54" r="3" fill="#ffffff" opacity="0.85" />
        </g>
      );
    }
    // rank 6, 7: visor robot
    return (
      <g>
        <rect x="30" y="50" width="60" height="22" rx="11" fill={`url(#${id('core')})`} stroke={p.light} strokeWidth="1.5" />
        <line x1="36" y1="61" x2="84" y2="61" stroke={p.coreDark} strokeWidth="2" opacity="0.7" />
        <circle cx="44" cy="61" r="3" fill="#ffffff" opacity="0.85" />
        <circle cx="76" cy="61" r="3" fill="#ffffff" opacity="0.85" />
      </g>
    );
  };

  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      role="img"
      aria-label={`Rank ${p.name}`}
      className={className}
      style={dim ? { filter: 'grayscale(0.4) brightness(0.55)', opacity: 0.75 } : undefined}
    >
      <defs>
        <linearGradient id={id('shield')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={p.light} />
          <stop offset="0.5" stopColor={p.main} />
          <stop offset="1" stopColor={p.dark} />
        </linearGradient>
        <linearGradient id={id('core')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.core} />
          <stop offset="1" stopColor={p.coreDark} />
        </linearGradient>
        <radialGradient id={id('aura')} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0.55" stopColor={p.glow} stopOpacity="0" />
          <stop offset="1" stopColor={p.glow} stopOpacity="0.45" />
        </radialGradient>
        <clipPath id={id('clip')}>
          <path d={SHIELD} />
        </clipPath>
      </defs>

      {r >= 4 && <circle cx="60" cy="60" r="58" fill={`url(#${id('aura')})`} />}
      {r >= 3 && (
        <g opacity="0.9">
          <path d="M22 42 L6 28 L6 92 L22 80 Z" fill={`url(#${id('shield')})`} stroke={p.light} strokeWidth="1" />
          <path d="M98 42 L114 28 L114 92 L98 80 Z" fill={`url(#${id('shield')})`} stroke={p.light} strokeWidth="1" />
        </g>
      )}
      {r >= 4 && (
        <circle
          cx="60"
          cy="60"
          r="52"
          fill="none"
          stroke={p.core}
          strokeOpacity="0.6"
          strokeWidth="2"
          strokeDasharray="5 4"
        />
      )}

      <path d={SHIELD} fill={`url(#${id('shield')})`} />
      <g clipPath={`url(#${id('clip')})`}>
        {renderCore()}
        {chevrons}
        <path
          className="rank-shine"
          d="M10 48 L48 10 L86 10 L48 48 Z"
          fill="#ffffff"
          opacity="0.12"
        />
      </g>
      <path d={SHIELD} fill="none" stroke={p.light} strokeWidth="2" opacity="0.9" />
    </svg>
  );
}
