import { useEffect, useRef } from 'react';
import { RANKS } from '../core/rank';
import { useBackHandler } from '../hooks/useBackHandler';
import { STR } from '../strings';
import RankBadge from './RankBadge';
import RankCarousel from './RankCarousel';
import { RANK_PALETTES } from './rankPalette';

interface Props {
  /** Chỉ số rank hiện tại của người dùng. */
  currentRank: number;
  /** Tổng kcal đã đốt, dùng để tính "còn bao nhiêu kcal". */
  totalKcal: number;
  onClose: () => void;
}

/**
 * Màn hình xem rank phủ kín màn hình, mở bằng cách bấm vào huy hiệu rank.
 * Gồm: rank hiện tại, dải lướt ngang và bảng chi tiết đủ 8 rank.
 */
export default function RankScreen({ currentRank, totalKcal, onClose }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const current = RANKS[currentRank] ?? RANKS[0];

  useBackHandler(true, onClose);

  // Esc để đóng + chặn trang nền cuộn khi màn hình đang mở.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const next = RANKS[currentRank + 1] ?? null;
  const toNext = next ? Math.max(0, next.minKcal - totalKcal) : 0;

  return (
    <div className="rankscreen" role="dialog" aria-modal="true" aria-label={STR.rank.title}>
      <div className="rankscreen-bg" aria-hidden="true" />

      <div className="rankscreen-body">
        <div className="rankscreen-top">
          <span className="rankscreen-title">{STR.rank.title}</span>
          <button
            ref={closeRef}
            type="button"
            className="rankscreen-close"
            onClick={onClose}
            aria-label={STR.rank.close}
          >
            ×
          </button>
        </div>

        <div className="rankscreen-hero">
          <span
            className="rankscreen-badge"
            style={{ '--glow': RANK_PALETTES[currentRank]?.glow } as React.CSSProperties}
          >
            <RankBadge rank={currentRank} size={104} />
          </span>
          <span className="rankscreen-hero-name" style={{ color: RANK_PALETTES[currentRank]?.light }}>
            {current.name}
          </span>
          <span className="rankscreen-hero-title">{current.title}</span>
          <span className="rankscreen-hero-kcal">
            {totalKcal.toLocaleString('vi-VN')} {STR.hero.totalBurn}
          </span>
          {next ? (
            <span className="rankscreen-hero-next">
              {STR.rank.remaining} {toNext.toLocaleString('vi-VN')} kcal {STR.rank.toNext}{' '}
              <strong>{next.name}</strong>
            </span>
          ) : (
            <span className="rankscreen-hero-next">{STR.rank.maxed}</span>
          )}
        </div>

        <RankCarousel currentRank={currentRank} totalKcal={totalKcal} />

        <div className="rankscreen-list-head">{STR.rank.allRanks}</div>
        <ul className="rankscreen-list">
          {RANKS.map((rk, i) => {
            const achieved = rk.minKcal <= totalKcal;
            const isCurrent = i === currentRank;
            const palette = RANK_PALETTES[i];
            return (
              <li
                key={rk.key}
                className={`rankscreen-row${isCurrent ? ' current' : ''}${
                  achieved ? ' done' : ''
                }`}
                style={{ '--row': palette?.glow } as React.CSSProperties}
              >
                <span className="rankscreen-row-badge">
                  <RankBadge rank={i} size={40} dim={!achieved && !isCurrent} />
                </span>
                <span className="rankscreen-row-main">
                  <span className="rankscreen-row-name" style={{ color: achieved ? palette?.light : undefined }}>
                    {rk.name}
                    <small className="rankscreen-row-title"> · {rk.title}</small>
                  </span>
                  <span className="rankscreen-row-kcal">
                    {rk.minKcal.toLocaleString('vi-VN')} kcal
                  </span>
                </span>
                <span className="rankscreen-row-status">
                  {isCurrent
                    ? STR.rank.current
                    : achieved
                      ? STR.rank.achieved
                      : `${STR.rank.remaining} ${(rk.minKcal - totalKcal).toLocaleString('vi-VN')}`}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
