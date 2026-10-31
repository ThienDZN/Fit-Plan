import { useEffect, useRef, useState } from 'react';
import { parseDateKey } from '../core/dates';
import { rankFor } from '../core/rank';
import { totalBurn } from '../core/summary';
import type { Store } from '../core/types';
import { STR } from '../strings';
import RankUpOverlay from './RankUpOverlay';

interface Props {
  store: Store;
  todayKey: string;
}

export default function Hero({ store, todayKey }: Props) {
  const total = totalBurn(store);
  const { current, next, progress } = rankFor(total);
  const d = parseDateKey(todayKey);

  const prevKeyRef = useRef<string | null>(null);
  const [rankUp, setRankUp] = useState<{ name: string; icon: string } | null>(null);

  useEffect(() => {
    if (prevKeyRef.current == null) {
      prevKeyRef.current = current.key;
      return;
    }
    if (prevKeyRef.current !== current.key) {
      setRankUp({ name: current.name, icon: current.icon });
      prevKeyRef.current = current.key;
    }
  }, [current.key, current.name, current.icon]);

  return (
    <header className="hero">
      <div className="hero-date">
        <strong>{STR.weekdayShort[d.getDay()]}</strong>
        <span>
          {d.getDate()}/{d.getMonth() + 1}/{d.getFullYear()}
        </span>
      </div>

      <div className="rank-badge">
        <span className="rank-badge-ring" aria-hidden="true" />
        <span className="rank-badge-icon" aria-hidden="true">
          {current.icon}
        </span>
        <div className="rank-badge-info">
          <div className="rank-badge-name">{current.name}</div>
          <div className="rank-badge-kcal">
            {total.toLocaleString('vi-VN')} {STR.hero.totalBurn}
          </div>
        </div>
      </div>

      {next ? (
        <div className="hero-progress">
          <div className="hero-progress-track">
            <div className="hero-progress-fill" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
          <span className="hero-progress-label">
            {next.icon} {next.name} · {Math.round(next.minKcal - total).toLocaleString('vi-VN')} kcal
          </span>
        </div>
      ) : (
        <div className="hero-progress-label">Đã đạt rank cao nhất</div>
      )}

      {rankUp && (
        <RankUpOverlay name={rankUp.name} icon={rankUp.icon} onClose={() => setRankUp(null)} />
      )}
    </header>
  );
}
