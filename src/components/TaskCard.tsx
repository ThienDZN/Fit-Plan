import { useState } from 'react';
import { sfx } from '../audio/sfx';
import { plan, stepGoalOf, stepsKcal } from '../core/formulas';
import { evaluate } from '../core/report';
import { checkTasks, taskCrystals } from '../core/tasks';
import type { PersonalTargets } from '../core/targets';
import type { Day, Oil, Settings } from '../core/types';
import { STR } from '../strings';
import { CrystalIcon } from './FxLayer';

interface Props {
  day: Day;
  kg: number;
  settings: Settings;
  /** Calo nền: calo khuyến nghị từ "Tình trạng cơ thể", không có thì lấy settings.base. */
  baseKcal?: number;
  /** Mục tiêu tính theo chỉ số cơ thể (null = dùng số trong Cài đặt). */
  personal?: PersonalTargets | null;
  onChange: (day: Day) => void;
}

const OILS: Oil[] = ['none', 'low', 'high'];

/** Ô nhập số có đơn vị và dòng trạng thái nhỏ bên dưới. */
function NumField({
  label,
  unit,
  value,
  status,
  tone,
  onChange,
}: {
  label: string;
  unit: string;
  value: number;
  status: string;
  tone?: 'ok' | 'over';
  onChange: (v: number) => void;
}) {
  return (
    <label className="tf">
      <span className="tf-label">{label}</span>
      <span className="tf-input">
        <input
          type="number"
          min={0}
          value={value || ''}
          onChange={(e) => onChange(Number(e.target.value))}
          placeholder="0"
        />
        <em>{unit}</em>
      </span>
      <span className={`tf-status${tone ? ` ${tone}` : ''}`}>{status}</span>
    </label>
  );
}

export default function TaskCard({ day, kg, settings, baseKcal, personal, onChange }: Props) {
  const [error, setError] = useState<string | null>(null);
  // Chế độ sửa: mở khi bấm "Sửa đổi" sau khi đã xác nhận.
  const [editing, setEditing] = useState(false);
  const p = plan(day, kg);
  const evaluation = day.res != null ? evaluate(day, kg, settings, baseKcal) : null;
  const reported = day.res != null;

  const sugarPct = Math.min(100, (day.sugar / settings.sug) * 100);
  const sugarOver = day.sugar > settings.sug;
  const sugarStatus = sugarOver
    ? `${STR.task.sugarOver} ${day.sugar - settings.sug} ${STR.task.sugarUnit}`
    : `${STR.task.sugarLeft} ${settings.sug - day.sugar} ${STR.task.sugarUnit}`;

  const protShort = settings.protMin - day.prot;
  const protStatus =
    protShort > 0
      ? `${STR.task.protLeft} ${protShort} ${STR.task.protUnit}`
      : STR.task.protEnough;

  const stepGoal = stepGoalOf(settings);
  const steps = day.steps ?? 0;
  const stepsDone = steps >= stepGoal;
  const stepsStatus = stepsDone
    ? STR.task.stepsDone(stepsKcal(steps, kg))
    : STR.task.stepsLeft(stepGoal - steps, stepGoal);
  const stepsPct = Math.min(100, (steps / stepGoal) * 100);

  const set = (patch: Partial<Day>) => onChange({ ...day, ...patch });
  const tasks = checkTasks(day, kg, settings, baseKcal);
  const earned = taskCrystals(day, kg, settings, baseKcal);

  const summarize = () => {
    if (p === 0 && !day.work && day.reason.trim().length < 3) {
      setError(STR.report.restReasonTooShort);
      return;
    }
    setError(null);
    const r = evaluate(day, kg, settings, baseKcal);
    const next: Day = { ...day, res: r.ok ? 'ok' : 'fail' };
    onChange(next);
    sfx(r.ok ? 'success' : 'fail');
    setEditing(false);
  };

  const cancelEdit = () => {
    setError(null);
    setEditing(false);
  };

  // Đã xác nhận và không ở chế độ sửa -> chỉ đọc.
  const locked = reported && !editing;

  return (
    <section className="card task-card">
      <div className="task-head">
        <div>
          <h2 className="card-title">{STR.task.title}</h2>
          <p className="task-sub">{STR.task.subtitle}</p>
          {personal && (
            <p className="task-personal">
              {STR.task.personalNote(
                personal.sugarMax,
                personal.protMin,
                personal.stepGoal,
                `${Number(personal.basis.date.slice(8, 10))}/${Number(personal.basis.date.slice(5, 7))}`,
                personal.basis.overfat,
              )}
            </p>
          )}
        </div>
        {reported && (
          <span className={`task-badge ${evaluation?.ok ? 'ok' : 'fail'}`}>
            {evaluation?.ok ? STR.task.ok : STR.task.fail}
          </span>
        )}
      </div>

      {/* 1. Ăn uống: đường, dầu mỡ, calo, protein */}
      <fieldset className="task-fields" disabled={locked}>
      <div className="task-inputs">
        <div className="tf-sugar">
          <NumField
            label={STR.task.sugar}
            unit={STR.task.sugarUnit}
            value={day.sugar}
            status={sugarStatus}
            tone={sugarOver ? 'over' : undefined}
            onChange={(v) => set({ sugar: v })}
          />
          <div className="sugar-bar" aria-hidden="true">
            <div
              className={`sugar-fill${sugarOver ? ' over' : ''}`}
              style={{ width: `${sugarPct}%` }}
            />
          </div>
        </div>

        <NumField
          label={STR.task.eat}
          unit={STR.kcalUnit}
          value={day.eat}
          status={
            evaluation
              ? `${STR.task.diffLabel}: ${evaluation.diffKcal > 0 ? '+' : ''}${evaluation.diffKcal}`
              : ''
          }
          onChange={(v) => set({ eat: v })}
        />

        <NumField
          label={STR.task.prot}
          unit={STR.task.protUnit}
          value={day.prot}
          status={protStatus}
          tone={protShort > 0 ? undefined : 'ok'}
          onChange={(v) => set({ prot: v })}
        />

        <div className="tf-steps">
          <NumField
            label={STR.task.steps}
            unit={STR.task.stepsUnit}
            value={steps}
            status={stepsStatus}
            tone={stepsDone ? 'ok' : undefined}
            onChange={(v) => set({ steps: Math.max(0, Math.round(v)) })}
          />
          <div className="sugar-bar steps-bar" aria-hidden="true">
            <div className={`sugar-fill${stepsDone ? ' done' : ''}`} style={{ width: `${stepsPct}%` }} />
          </div>
        </div>
      </div>

      {/* 2. Dầu mỡ */}
      <fieldset className="oil-seg">
        <legend>{STR.task.oil}</legend>
        {OILS.map((o) => (
          <label key={o} className={day.oil === o ? 'active' : ''}>
            <input
              type="radio"
              name="oil"
              value={o}
              checked={day.oil === o}
              onChange={() => set({ oil: o })}
            />
            <span>
              {o === 'none' ? STR.task.oilNone : o === 'low' ? STR.task.oilLow : STR.task.oilHigh}
            </span>
          </label>
        ))}
      </fieldset>

      </fieldset>

      <ul className="task-list" aria-label={STR.task.listTitle}>
        {tasks.map((t) => (
          <li key={t.id} className={!t.applies ? 'na' : t.done ? 'done' : ''}>
            <span className="tl-check" aria-hidden="true">
              {t.done ? '✓' : ''}
            </span>
            <span className="tl-name">
              {STR.task.names[t.id]}
              {!t.applies && ` · ${STR.task.restDay}`}
            </span>
            <span className="tl-reward">
              +{t.reward} <CrystalIcon size={13} />
            </span>
          </li>
        ))}
      </ul>
      {reported && earned > 0 && <p className="task-earned">{STR.task.earned(earned)}</p>}

      {error && <p className="error">{error}</p>}

      {locked ? (
        <div className="task-locked">
          <span className="task-locked-text">
            <strong>{STR.task.locked}</strong>
            <em>{STR.task.lockedHint}</em>
          </span>
          <button type="button" className="btn btn-ghost" onClick={() => setEditing(true)}>
            {STR.task.edit}
          </button>
        </div>
      ) : (
        <div className="task-actions">
          {reported && (
            <button type="button" className="btn btn-ghost" onClick={cancelEdit}>
              {STR.task.cancel}
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={summarize}>
            {STR.task.summarize}
          </button>
        </div>
      )}

      {/* 3. Kết quả */}
      {evaluation && (
        <div className={`result ${evaluation.ok ? 'ok' : 'fail'}`}>
          <div className="result-head">
            <span className="result-title">
              {evaluation.ok ? STR.task.ok : STR.task.fail}
            </span>
            <span className="result-hint">
              {evaluation.ok ? STR.task.okHint : STR.task.failHint}
            </span>
          </div>

          <div className="result-stats">
            <span>
              {STR.task.eatLabel}
              <strong>
                {evaluation.eat} {STR.kcalUnit}
              </strong>
            </span>
            <span>
              {STR.task.outLabel}
              <strong>
                {evaluation.outKcal} {STR.kcalUnit}
              </strong>
            </span>
            <span>
              {STR.task.diffLabel}
              <strong className={evaluation.diffKcal > 0 ? 'diff-pos' : 'diff-neg'}>
                {evaluation.diffKcal > 0 ? '+' : ''}
                {evaluation.diffKcal} {STR.kcalUnit}
              </strong>
            </span>
          </div>

          {evaluation.reasons.length > 0 && (
            <ul className="reasons">
              {evaluation.reasons.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
