import { useCallback, useEffect, useRef, useState } from 'react';
import { parseDateKey } from '../core/dates';
import { rankFor } from '../core/rank';
import { rescuableDay, STREAK_MILESTONES, streakClaimable, streakOf, totalBurn } from '../core/summary';
import type { BodyCheck, Store } from '../core/types';
import { STR } from '../strings';
import BodyCheckCard from './BodyCheckCard';
import RankBadge from './RankBadge';
import RankScreen from './RankScreen';
import RankUpOverlay from './RankUpOverlay';
import { streakSkinProgress } from '../core/shop';
import StreakChip, { StreakMilestone } from './StreakChip';

interface Props {
  store: Store;
  todayKey: string;
  /** Cân nặng đang dùng để tính năng lượng. */
  kg: number;
  onBodyCheck: (monthKey: string, check: BodyCheck) => void;
  /** Dùng một vé cập nhật cơ thể (mua trong shop). */
  /** Dùng vé cứu chuỗi cho một ngày. */
  onRescueStreak: (dateKey: string) => void;
  /** Nhận thưởng chuỗi hôm nay. */
  onClaimStreak: () => void;
}

const SEGMENTS = 10;

export default function Hero({
  store,
  todayKey,
  kg,
  onBodyCheck,
  onRescueStreak,
  onClaimStreak,
}: Props) {
  const total = totalBurn(store);
  const { current, next, progress } = rankFor(total);
  const d = parseDateKey(todayKey);

  const prevKeyRef = useRef<string | null>(null);
  const [rankUp, setRankUp] = useState<{ name: string; rank: number } | null>(null);
  const [showRanks, setShowRanks] = useState(false);

  const streak = streakOf(store, todayKey);
  const streakNow = streak.current;
  const prevStreakRef = useRef<number | null>(null);
  const [milestone, setMilestone] = useState<number | null>(null);
  const closeMilestone = useCallback(() => setMilestone(null), []);

  // Chuỗi vừa vượt một mốc trong lúc đang mở app -> chúc mừng.
  useEffect(() => {
    const prev = prevStreakRef.current;
    prevStreakRef.current = streakNow;
    if (prev == null || streakNow <= prev) return;
    const hit = STREAK_MILESTONES.find((m) => prev < m && streakNow >= m);
    if (hit) setMilestone(hit);
  }, [streakNow]);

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

      <BodyCheckCard
        store={store}
        todayKey={todayKey}
        kg={kg}
        onSave={onBodyCheck}
      />

      <div className="rank-card">
        <button
          type="button"
          className="rank-card-badge"
          onClick={() => setShowRanks(true)}
          aria-label={STR.rank.title}
        >
          <RankBadge rank={RANKS_INDEX[current.key] ?? 0} size={96} />
          <span className="rank-card-hint" aria-hidden="true">
            {STR.rank.open}
          </span>
        </button>
        <div className="rank-card-info">
          <div className="rank-card-name font-display">{current.name}</div>
          <div className="rank-card-kcal">
            {total.toLocaleString('vi-VN')} {STR.hero.totalBurn}
          </div>
        </div>
      </div>

      <StreakChip
        streak={streak}
        rescueDay={rescuableDay(store, todayKey)}
        tickets={store.shop.streakTickets}
        onRescue={onRescueStreak}
        claimable={streakClaimable(store, todayKey)}
        claimed={store.shop.streakClaims?.[todayKey] != null}
        onClaim={onClaimStreak}
        skin={streakSkinProgress(store, todayKey)}
      />

      {showRanks && (
        <RankScreen
          currentRank={RANKS_INDEX[current.key] ?? 0}
          totalKcal={total}
          onClose={() => setShowRanks(false)}
        />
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

      {milestone != null && <StreakMilestone days={milestone} onClose={closeMilestone} />}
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
