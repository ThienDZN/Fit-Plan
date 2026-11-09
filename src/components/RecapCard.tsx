import { useState } from 'react';
import { weekRangeLabel, type WeekRecap } from '../core/summary';
import { STR } from '../strings';

const SEEN_KEY = 'fitplan.recapSeen';

function seenMonday(): string | null {
  try {
    return localStorage.getItem(SEEN_KEY);
  } catch {
    return null;
  }
}

/** Thẻ tóm tắt tuần trước; bấm Ẩn thì tới tuần sau mới hiện lại. */
export default function RecapCard({ recap }: { recap: WeekRecap }) {
  const [hidden, setHidden] = useState(() => seenMonday() === recap.monday);
  if (hidden) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(SEEN_KEY, recap.monday);
    } catch {
      // Không lưu được thì chỉ ẩn trong lần mở này.
    }
    setHidden(true);
  };

  const vs = recap.trained - recap.trainedBefore;

  return (
    <section className="card recap-card">
      <div className="recap-head">
        <div>
          <h2 className="card-title">{STR.recap.title}</h2>
          <p className="muted">{weekRangeLabel(recap.monday)}</p>
        </div>
        <button type="button" className="btn btn-ghost" onClick={dismiss}>
          {STR.recap.dismiss}
        </button>
      </div>
      <div className="recap-grid">
        <span>
          <strong>{recap.trained}</strong>
          {STR.recap.trained}
          <em className={vs >= 0 ? 'up' : 'down'}>{STR.recap.vsBefore(vs)}</em>
        </span>
        <span>
          <strong>{recap.rested}</strong>
          {STR.recap.rested}
        </span>
        <span>
          <strong>{recap.missed}</strong>
          {STR.recap.missed}
        </span>
        <span>
          <strong>{recap.burn.toLocaleString('vi-VN')}</strong>
          {STR.recap.burn}
        </span>
        <span className="recap-wide">
          <strong>
            {recap.weightDelta == null
              ? '—'
              : `${recap.weightDelta > 0 ? '+' : ''}${recap.weightDelta} kg`}
          </strong>
          {STR.recap.weight}
          {recap.weightDelta == null && <em>{STR.recap.noWeight}</em>}
        </span>
      </div>
    </section>
  );
}
