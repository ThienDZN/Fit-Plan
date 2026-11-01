import { useMemo, useState } from 'react';
import { ACTIVITIES, DURATION_MAX, DURATION_MIN, DURATION_STEP, INTENSITIES } from '../config';
import { plan, sessionKcal } from '../core/formulas';
import type { Day, Intensity, Session } from '../core/types';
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
const ACTIVITY_OPTIONS = ACTIVITIES.map((a) => ({ value: a.id, label: a.name }));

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

/** Lý do nghỉ dựng sẵn; mục cuối mở ô nhập tự do. */
const PRESET_REASONS = [
  'Đau cơ',
  'Ốm',
  'Thi cử',
  'Làm muộn',
  'Thiếu ngủ',
  'Đi xa',
  'Chủ nhật nghỉ',
  'Lý do khác',
];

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
          options={ACTIVITY_OPTIONS}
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

const REASON_OPTIONS = PRESET_REASONS.map((label, i) => ({ value: i, label }));

const CUSTOM = PRESET_REASONS.length - 1;

/** Lý do đã lưu nằm trong `day.reason`, các lý do cách nhau bằng dấu " · ". */
function splitReasons(reason: string): string[] {
  return reason
    .split(' · ')
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Ngày nghỉ: chọn lý do bằng bánh lăn dọc, thêm được nhiều lý do. */
function RestPicker({ day, onChange }: { day: Day; onChange: (day: Day) => void }) {
  const reasons = useMemo(() => splitReasons(day.reason), [day.reason]);
  const [pick, setPick] = useState(0);
  const [custom, setCustom] = useState('');

  const isCustom = pick === CUSTOM;
  const staged = isCustom ? custom.trim() : PRESET_REASONS[pick];

  const addReason = () => {
    if (!staged || reasons.includes(staged)) return;
    onChange({ ...day, reason: [...reasons, staged].join(' · ') });
    setCustom('');
    setPick(0);
  };

  const removeReason = (index: number) => {
    onChange({ ...day, reason: reasons.filter((_, i) => i !== index).join(' · ') });
  };

  return (
    <>
      <div className="wheels wheels-single">
        <ScrollWheel
          label={STR.rest.reason}
          value={pick}
          options={REASON_OPTIONS}
          onChange={setPick}
        />
      </div>

      {isCustom && (
        <label className="field">
          <span>{STR.rest.customLabel}</span>
          <input
            type="text"
            value={custom}
            placeholder={STR.rest.customPlaceholder}
            onChange={(e) => setCustom(e.target.value)}
          />
        </label>
      )}

      <div className="session-foot">
        <button
          type="button"
          className="btn btn-add"
          onClick={addReason}
          disabled={!staged || reasons.includes(staged)}
        >
          ＋ {STR.rest.addReason}
        </button>
      </div>

      {reasons.length === 0 ? (
        <p className="muted rest-empty">{STR.rest.empty}</p>
      ) : (
        <div className="rest-chips">
          {reasons.map((r, i) => (
            <span className="rest-chip" key={`${r}-${i}`}>
              {r}
              <button
                type="button"
                className="btn btn-icon"
                onClick={() => removeReason(i)}
                aria-label={`${STR.rest.deleteReason}: ${r}`}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
    </>
  );
}

export default function WorkoutCard({ day, kg, prevWeight, onChange }: Props) {
  const isRest = plan(day, kg) === 0;
  const prevOf = prevWeight ?? (() => null);

  // Đã xác nhận và không ở chế độ sửa -> chỉ đọc.
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const locked = day.work && !editing;

  /**
   * Xác nhận buổi tập: bật `day.work`.
   *
   * Đây cũng là chỗ duy nhất bật cờ này — trước đây không nơi nào bật nên
   * `burn()` luôn trả 0 và "kcal đốt" luôn bằng 0 dù đã chọn buổi tập.
   */
  const confirm = () => {
    const hasWork = day.ss.some((s) => s.a !== 0 && s.min > 0);
    if (!hasWork) {
      setError(STR.workout.needSession);
      return;
    }
    setError(null);
    onChange({ ...day, work: true });
    setEditing(false);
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
    if (rest) update(() => ({ work: false, ss: [{ a: 0, min: 60, lv: 1 }] }));
    else update(() => ({ work: false, ss: [{ a: 1, min: 60, lv: 1 }] }));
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
    <section className="card" id="day-detail">
      <h2 className="card-title">{STR.cards.workout}</h2>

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
        <RestPicker day={day} onChange={onChange} />
      ) : (
        <fieldset className="task-fields" disabled={locked}>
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
        </fieldset>
      )}

      {error && <p className="task-error">{error}</p>}

      {/* Xác nhận -> khoá lại -> Sửa đổi để mở */}
      {isRest ? null : locked ? (
        <div className="task-locked">
          <span className="task-locked-text">
            <strong>
              {STR.workout.locked} · {STR.workout.ok}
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
          <button type="button" className="btn btn-primary" onClick={confirm}>
            {STR.workout.confirm}
          </button>
        </div>
      )}
    </section>
  );
}
