import { useEffect } from 'react';
import type { Streak } from '../core/summary';
import { useBackHandler } from '../hooks/useBackHandler';
import { STR } from '../strings';

/** Ngọn lửa chuỗi kỷ luật: số ngày tập liên tiếp, kỷ lục và mốc kế tiếp. */
export default function StreakChip({ streak }: { streak: Streak }) {
  const pct = streak.next ? Math.min(100, (streak.current / streak.next) * 100) : 100;
  return (
    <div className={`streak-chip${streak.current > 0 ? ' lit' : ''}`}>
      <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" className="streak-flame">
        <path
          d="M12 2c1 3.5 5 5.6 5 10.2A5 5 0 0 1 12 17.4a5 5 0 0 1-5-5.2c0-2.3 1.2-3.7 2.2-4.8.2 1.6.9 2.6 1.9 3.1C11 7.8 11.3 4.6 12 2z"
          fill="currentColor"
        />
        <path
          d="M12 21.5a3 3 0 0 1-3-3c0-1.7 1.4-2.6 2-3.9.9 1.4 4 2 4 3.9a3 3 0 0 1-3 3z"
          fill="#fff6e0"
          opacity="0.85"
        />
      </svg>
      <div className="streak-text">
        <span className="streak-label">{STR.streak.label}</span>
        <strong>
          {streak.current} <small>{STR.streak.days}</small>
        </strong>
        <span className="streak-sub">
          {STR.streak.best} {streak.best}
          {' · '}
          {streak.next ? STR.streak.next(streak.next) : STR.streak.maxed}
        </span>
        <span className="streak-bar" aria-hidden="true">
          <span style={{ width: `${pct}%` }} />
        </span>
      </div>
    </div>
  );
}

/** Màn chúc mừng khi chuỗi vừa chạm một mốc; tự đóng sau 4,2 giây. */
export function StreakMilestone({ days, onClose }: { days: number; onClose: () => void }) {
  useBackHandler(true, onClose);
  useEffect(() => {
    const t = window.setTimeout(onClose, 4200);
    try {
      navigator.vibrate?.([30, 60, 30]);
    } catch {
      // Máy không hỗ trợ rung.
    }
    return () => window.clearTimeout(t);
  }, [onClose]);

  return (
    <div className="rankup" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="rankup-card milestone-card">
        <div className="milestone-num">{days}</div>
        <div className="rankup-congrats">{STR.streak.milestone(days)}</div>
        <div className="rankup-text">{STR.streak.milestoneHint}</div>
      </div>
    </div>
  );
}
