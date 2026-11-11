import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ACTIVITIES, DURATION_MAX, DURATION_MIN, DURATION_STEP, INTENSITIES } from '../config';
import { sfx } from '../audio/sfx';
import { plan, sessionKcal } from '../core/formulas';
import type { Day, Intensity, Session } from '../core/types';
import { useBackHandler } from '../hooks/useBackHandler';
import { STR } from '../strings';
import ActivityIcon from './ActivityIcon';
import ScrollWheel from './ScrollWheel';

interface Props {
  day: Day;
  kg: number;
  /** Tạ của buổi cùng loại gần nhất trước ngày đang xem (null nếu chưa từng tập). */
  prevWeight?: (activityId: number) => number | null;
  onChange: (day: Day) => void;
}
const ACTIVITY_OPTIONS = ACTIVITIES.filter((a) => !a.hidden).map((a) => ({ value: a.id, label: a.name }));

/** Bài đã ẩn (vd. "Đi bộ 6000 bước" cũ) vẫn hiện nếu buổi này đang dùng, để dữ liệu cũ không bị đổi. */
function activityOptions(current: number) {
  if (ACTIVITY_OPTIONS.some((o) => o.value === current)) return ACTIVITY_OPTIONS;
  const a = ACTIVITIES.find((x) => x.id === current);
  return a ? [...ACTIVITY_OPTIONS, { value: a.id, label: a.name }] : ACTIVITY_OPTIONS;
}

const INTENSITY_OPTIONS = INTENSITIES.map((i) => ({ value: i.lv, label: i.name }));

const WEIGHT_OPTIONS = Array.from({ length: 41 }, (_, i) => {
  const v = i * 2.5; // 0 → 100 kg, mỗi nấc 2.5 kg
  return { value: v, label: v === 0 ? 'Không' : `${v}` };
});

const DURATION_OPTIONS = Array.from(
  { length: (DURATION_MAX - DURATION_MIN) / DURATION_STEP + 1 },
  (_, i) => {
    const v = DURATION_MIN + i * DURATION_STEP;
    return { value: v, label: `${v} phút` };
  },
);

/**
 * Một buổi tập: bốn bánh lăn dọc (bài tập · thời lượng · cường độ · mức tạ)
 * đặt cạnh nhau như cột chọn ngày giờ.
 */
function SessionRow({
  index,
  session,
  kg,
  prevKg,
  onChange,
  onRemove,
}: {
  index: number;
  session: Session;
  kg: number;
  prevKg: number | null;
  onChange: (patch: Partial<Session>) => void;
  onRemove?: () => void;
}) {
  const isRest = session.a === 0;
  const kcal = Math.round(sessionKcal(session, kg));
  // Chỉ hiện ghi chú "tạ buổi trước" khi người dùng chọn Giữ tạ / Tăng tạ
  // mà trước đó đã từng tập đúng bài này.
  const carryWeight = session.lv !== 0;
  const weight = session.weightKg ?? (carryWeight && prevKg != null ? prevKg : 0);

  /** Chọn cường độ: "giữ tạ" lấy tạ buổi trước, "tăng tạ" cộng thêm 2.5 kg. */
  const pickIntensity = (lv: Intensity) => {
    if (lv === 1 && prevKg != null) onChange({ lv, weightKg: prevKg });
    else if (lv === 0) onChange({ lv, weightKg: weight > 0 ? Math.max(0, weight - 2.5) : 0 });
    else if (lv === 2) onChange({ lv, weightKg: weight + 2.5 });
    else onChange({ lv });
  };

  return (
    <div className="session">
      <div className="session-head">
        <span className="session-name">
          {index === 0 ? STR.workout.mainSession : `${STR.workout.extraSession} ${index}`}
        </span>
        <span className="session-kcal">
          {kcal} <span>{STR.workout.estKcal}</span>
        </span>
        {onRemove && (
          <button
            type="button"
            className="btn btn-icon"
            onClick={onRemove}
            aria-label={STR.workout.deleteSession}
          >
            ×
          </button>
        )}
      </div>

      <div className="wheels">
        <ScrollWheel
          label="Bài tập"
          value={session.a}
          options={activityOptions(session.a)}
          icon={(id) => <ActivityIcon icon={ACTIVITIES[id]?.icon ?? 'rest'} size={18} />}
          onChange={(v) => onChange({ a: v })}
        />
        <ScrollWheel
          label="Phút"
          value={session.min}
          options={DURATION_OPTIONS}
          disabled={isRest}
          onChange={(v) => onChange({ min: v })}
        />
        <ScrollWheel
          label="Cường độ"
          value={session.lv}
          options={INTENSITY_OPTIONS}
          disabled={isRest}
          onChange={(v) => pickIntensity(v as Intensity)}
        />
        <ScrollWheel
          label="Tạ (kg)"
          value={weight}
          options={WEIGHT_OPTIONS}
          disabled={isRest}
          onChange={(v) => onChange({ weightKg: v })}
        />
      </div>

      {!isRest && carryWeight && (
        <div className="session-note">
          {prevKg != null
            ? `${STR.workout.weightPrev}: ${prevKg} kg`
            : STR.workout.weightNoPrev}
        </div>
      )}
    </div>
  );
}

/** Hộp thoại "Chấp nhận thất bại" cho ngày nghỉ — Nhãn Thần bắt nhận mình là kẻ thất bại. */
function ShameDialog({ onYes, onNo }: { onYes: () => void; onNo: () => void }) {
  const yesRef = useRef<HTMLButtonElement>(null);
  useBackHandler(true, onNo);
  useEffect(() => {
    yesRef.current?.focus();
  }, []);

  return createPortal(
    <div
      className="shame-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onNo();
      }}
    >
      <div
        className="shame-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="shame-title"
        aria-describedby="shame-text"
      >
        <span className="shame-icon" aria-hidden="true">
          <ActivityIcon icon="moon" size={30} />
        </span>
        <h3 id="shame-title">{STR.rest.dialogTitle}</h3>
        <p id="shame-text">{STR.rest.dialogText}</p>
        <div className="shame-actions">
          <button type="button" className="btn btn-ghost" onClick={onNo}>
            {STR.rest.dialogNo}
          </button>
          <button ref={yesRef} type="button" className="btn btn-danger" onClick={onYes}>
            {STR.rest.dialogYes}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

type Fx = 'sweep' | 'glitch' | null;

function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Máy không hỗ trợ rung.
  }
}

export default function WorkoutCard({ day, kg, prevWeight, onChange }: Props) {
  const isRest = plan(day, kg) === 0;
  const prevOf = prevWeight ?? (() => null);

  // Đã xác nhận và không ở chế độ sửa -> chỉ đọc.
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [fx, setFx] = useState<Fx>(null);

  useEffect(() => {
    if (!fx) return;
    const t = window.setTimeout(() => setFx(null), fx === 'sweep' ? 750 : 600);
    return () => window.clearTimeout(t);
  }, [fx]);

  const locked = day.work && !editing;

  /**
   * Xác nhận buổi tập: bật `day.work`. Ngày nghỉ thì phải qua hộp thoại
   * "kẻ thất bại" trước.
   */
  const confirm = () => {
    if (isRest) {
      setError(null);
      setAsking(true);
      return;
    }
    const hasWork = day.ss.some((s) => s.a !== 0 && s.min > 0);
    if (!hasWork) {
      setError(STR.workout.needSession);
      return;
    }
    setError(null);
    onChange({ ...day, work: true });
    setEditing(false);
    setFx('sweep');
    sfx('confirm');
    vibrate(25);
  };

  const confess = () => {
    setAsking(false);
    onChange({ ...day, work: true, reason: STR.rest.confessed });
    setEditing(false);
    setFx('glitch');
    sfx('fail');
    vibrate([60, 40, 60, 40, 120]);
  };

  const cancelEdit = () => {
    setError(null);
    setEditing(false);
  };

  /**
   * Gửi lên một *bản vá* thay vì cả ngày: `App` sẽ trộn bản vá vào `day`
   * mới nhất của store, nên đổi liên tiếp hai bánh lăn không mất dữ liệu.
   */
  const update = (patch: (current: Day) => Partial<Day>) => {
    onChange({ ...day, ...patch(day) });
  };

  const setMode = (rest: boolean) => {
    // Đổi chế độ thì phải xác nhận lại, và bỏ cờ đã tập để calo đốt về 0.
    setEditing(false);
    setError(null);
    if (rest) update(() => ({ work: false, reason: '', ss: [{ a: 0, min: 60, lv: 1 }] }));
    else update(() => ({ work: false, reason: '', ss: [{ a: 1, min: 60, lv: 1 }] }));
  };

  const updateSession = (index: number, patch: Partial<Session>) => {
    update((d) => ({ ss: d.ss.map((s, i) => (i === index ? { ...s, ...patch } : s)) }));
  };

  const addSession = () => {
    update((d) => ({ ss: [...d.ss, { a: 1, min: 30, lv: 1 }] }));
  };

  const removeSession = (index: number) => {
    if (index === 0) return;
    update((d) => ({ ss: d.ss.filter((_, i) => i !== index) }));
  };

  return (
    <section className={`card${fx === 'sweep' ? ' fx-sweep' : ''}`} id="day-detail">
      <h2 className="card-title">{STR.cards.workout}</h2>

      <div className={`workout-body${locked ? ' is-locked' : ''}`} inert={locked}>
        <div className="seg-mode">
          <button
            type="button"
            className={!isRest ? 'active' : ''}
            onClick={() => setMode(false)}
            aria-pressed={!isRest}
          >
            {STR.workout.training}
          </button>
          <button
            type="button"
            className={isRest ? 'active' : ''}
            onClick={() => setMode(true)}
            aria-pressed={isRest}
          >
            {STR.workout.restDay}
          </button>
        </div>

        {isRest ? (
          <div className="rest-note">
            <ActivityIcon icon="moon" size={22} />
            <span>{day.work ? STR.rest.confessed : STR.rest.hint}</span>
          </div>
        ) : (
          <>
            {day.ss.map((s, i) => (
              <SessionRow
                key={i}
                index={i}
                session={s}
                kg={kg}
                prevKg={prevOf(s.a)}
                onChange={(patch) => updateSession(i, patch)}
                onRemove={i > 0 ? () => removeSession(i) : undefined}
              />
            ))}

            <button type="button" className="btn btn-add" onClick={addSession}>
              ＋ {STR.workout.addSession}
            </button>
          </>
        )}
      </div>

      {error && <p className="task-error">{error}</p>}

      {/* Xác nhận -> khoá lại -> Sửa đổi để mở */}
      {locked ? (
        <div className="task-locked">
          <span className="task-locked-text">
            <strong>
              {isRest ? STR.rest.locked : `${STR.workout.locked} · ${STR.workout.ok}`}
            </strong>
            <em>{STR.workout.lockedHint}</em>
          </span>
          <button type="button" className="btn btn-ghost" onClick={() => setEditing(true)}>
            {STR.workout.edit}
          </button>
        </div>
      ) : (
        <div className="task-actions">
          {day.work && (
            <button type="button" className="btn btn-ghost" onClick={cancelEdit}>
              {STR.workout.cancel}
            </button>
          )}
          <button
            type="button"
            className={`btn ${isRest ? 'btn-danger' : 'btn-primary'}`}
            onClick={confirm}
          >
            {isRest ? STR.rest.confirm : STR.workout.confirm}
          </button>
        </div>
      )}

      {fx === 'glitch' &&
        createPortal(
          <div className="glitch-overlay" aria-hidden="true">
            <span>{STR.rest.glitch}</span>
          </div>,
          document.body,
        )}
      {asking && <ShameDialog onYes={confess} onNo={() => setAsking(false)} />}
    </section>
  );
}
