import { useEffect, useRef, useState } from 'react';
import { parseDateKey } from '../core/dates';
import { RANKS, rankFor } from '../core/rank';
import { totalBurn } from '../core/summary';
import type { Store } from '../core/types';
import { STR } from '../strings';
import RankBadge from './RankBadge';
import RankUpOverlay from './RankUpOverlay';

interface Props {
  store: Store;
  todayKey: string;
}

const SEGMENTS = 10;

export default function Hero({ store, todayKey }: Props) {
  const total = totalBurn(store);
  const { current, next, progress } = rankFor(total);
  const d = parseDateKey(todayKey);

  const prevKeyRef = useRef<string | null>(null);
  const [rankUp, setRankUp] = useState<{ name: string; rank: number } | null>(null);
  const [showRanks, setShowRanks] = useState(false);

  useEffect(() => {
    if (prevKeyRef.current == null) {
      prevKeyRef.current = current.key;
      return;
    }
    if (prevKeyRef.current !== current.key) {
      setRankUp({ name: current.name, rank: RANKS_INDEX[current.key] ?? 0 });
      prevKeyRef.current = current.key;
    }
  }, [current.key, current.name]);

  const filled = Math.round(progress * SEGMENTS);

  return (
    <header className="hero hud">
      <div className="hero-date">
        <strong>{STR.weekdayShort[d.getDay()]}</strong>
        <span>
          {d.getDate()}/{d.getMonth() + 1}/{d.getFullYear()}
        </span>
      </div>

      <div className="rank-card">
        <RankBadge rank={RANKS_INDEX[current.key] ?? 0} size={96} />
        <div className="rank-card-info">
          <div className="rank-card-name font-display">{current.name}</div>
          <div className="rank-card-kcal">
            {total.toLocaleString('vi-VN')} {STR.hero.totalBurn}
          </div>
        </div>
      </div>

      <button
        type="button"
        className="rank-toggle"
        onClick={() => setShowRanks((v) => !v)}
        aria-expanded={showRanks}
        aria-label={STR.rank.title}
      >
        {showRanks ? '▲' : '▼'}
      </button>

      {showRanks && (
        <div className="rank-list">
          {RANKS.map((rk, i) => (
            <div
              key={rk.key}
              className={`rank-list-item${rk.key === current.key ? ' current' : ''}`}
            >
              <RankBadge rank={i} size={40} dim={rk.key !== current.key} />
              <span className="rank-list-name">{rk.name}</span>
              <span className="rank-list-kcal">
                {rk.minKcal.toLocaleString('vi-VN')} kcal
              </span>
            </div>
          ))}
        </div>
      )}

      {next ? (
        <>
          <div className="seg-track" role="img" aria-label={`Tiến độ ${Math.round(progress * 100)}%`}>
            {Array.from({ length: SEGMENTS }, (_, i) => (
              <span
                key={i}
                className={`seg${i < filled ? ' filled' : ''}${i === filled - 1 ? ' tip' : ''}`}
              />
            ))}
          </div>
          <div className="rank-next">
            <RankBadge rank={RANKS_INDEX[next.key] ?? 1} size={44} dim />
            <span>
              {STR.rank.next}: <strong>{next.name}</strong> · {Math.round(progress * 100)}% ·{' '}
              {STR.rank.remaining}{' '}
              {Math.max(0, Math.round(next.minKcal - total)).toLocaleString('vi-VN')} kcal{' '}
              {STR.rank.toNext} {next.name}
            </span>
          </div>
        </>
      ) : (
        <div className="rank-max">Đã đạt rank cao nhất</div>
      )}

      {rankUp && (
        <RankUpOverlay name={rankUp.name} rank={rankUp.rank} onClose={() => setRankUp(null)} />
      )}
    </header>
  );
}

const RANKS_INDEX: Record<string, number> = {
  dong: 0,
  bac: 1,
  vang: 2,
  bachkim: 3,
  kimcuong: 4,
  tinhanh: 5,
  caothu: 6,
  chientuong: 7,
};
