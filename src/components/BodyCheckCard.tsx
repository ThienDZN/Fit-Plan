import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ACTIVITY_FACTORS,
  BODY_FIELDS,
  checkedInMonth,
  daysUntilWindow,
  inCheckWindow,
  monthKeyOf,
  recommendedKcal,
  smmPct,
  windowLabel,
  type BodyFieldKey,
} from '../core/bodyCheck';
import { parseDateKey } from '../core/dates';
import { averageWeight, energyPlan, forecastGoal, tdeeInputFrom, weeklyWeights } from '../core/energy';
import type { ActivityLevel, BodyCheck, Store } from '../core/types';
import { useBackHandler } from '../hooks/useBackHandler';
import { STR } from '../strings';

interface Props {
  store: Store;
  /** Ngày đang xem, dùng để biết tháng nào và đã tới cửa sổ cập nhật chưa. */
  todayKey: string;
  /** Cân nặng đang dùng để tính (kg). */
  kg: number;
  onSave: (monthKey: string, check: BodyCheck) => void;
  /** Ngoài 3 ngày cuối tháng thì phải dùng vé (mua trong shop) mới cập nhật được. */
  onSpendTicket?: () => void;
}

/** Giá trị rỗng cho một bản ghi mới. */
const EMPTY: BodyCheck = {
  kg: 0,
  smm: 0,
  fatPct: 0,
  bmi: 0,
  bmr: 0,
  activity: 'sedentary',
  note: '',
  ts: 0,
};

const GROUPS = [
  { key: 'composition', label: STR.bodyCheck.groupComposition },
  { key: 'obesity', label: STR.bodyCheck.groupObesity },
  { key: 'research', label: STR.bodyCheck.groupResearch },
] as const;

const DEFICIT_PICKS = [300, 400, 500, 600];

function fmtDate(key: string): string {
  const [y, m, d] = key.split('-');
  return `${Number(d)}/${Number(m)}/${y}`;
}

/**
 * "Tình trạng cơ thể" dưới ngày ở đầu trang.
 * Bấm vào thẻ mở màn hình chi tiết: chỉ số cơ thể, năng lượng & thâm hụt.
 * Nút cập nhật nằm cuối màn hình, chỉ bấm được trong 3 ngày cuối tháng.
 */
export default function BodyCheckCard({ store, todayKey, kg, onSave, onSpendTicket }: Props) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [noticeOk, setNoticeOk] = useState(false);
  const [draft, setDraft] = useState<Record<BodyFieldKey, string>>({
    kg: '',
    smm: '',
    fatPct: '',
    bmi: '',
    bmr: '',
  });
  const [activity, setActivity] = useState<ActivityLevel>('sedentary');
  const [note, setNote] = useState('');
  const [deficit, setDeficit] = useState(450);

  const d = parseDateKey(todayKey);
  const monthKey = monthKeyOf(todayKey);
  const saved = checkedInMonth(store.bodyChecks, todayKey);
  const inWindow = inCheckWindow(todayKey);
  const tickets = store.shop?.tickets ?? 0;
  // Ngoài cửa sổ cập nhật vẫn mở được nếu còn vé cập nhật cơ thể.
  const canUpdate = inWindow || tickets > 0;
  const daysLeft = daysUntilWindow(todayKey);
  const range = windowLabel(d.getFullYear(), d.getMonth());

  const recommended = recommendedKcal(saved);
  // Nhắc đỏ khi đã tới cửa sổ cập nhật mà tháng này chưa ghi.
  const needsAttention = inWindow && saved == null;

  // Năng lượng & thâm hụt, dùng chung công thức với thẻ ngoài trang chính.
  const input = tdeeInputFrom(store.settings, kg);
  const plan = input ? energyPlan(input, deficit) : null;
  const forecast = plan?.ok ? forecastGoal(kg, store.settings.goal, plan.kgPerWeek, todayKey) : null;
  const history = useMemo(() => weeklyWeights(store.weights).slice(-4).reverse(), [store.weights]);
  const avg = averageWeight(store.weights, 4);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 3200);
    return () => window.clearTimeout(t);
  }, [notice]);

  // Khoá cuộn nền + Esc để đóng
  // Back: đóng form cập nhật trước, rồi mới đóng màn chi tiết.
  useBackHandler(open || form, () => (form ? setForm(false) : setOpen(false)));

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (form) setForm(false);
      else setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, form]);

  const openForm = () => {
    if (!canUpdate) {
      setNoticeOk(false);
      setNotice(`${STR.bodyCheck.notYet} ${STR.bodyCheck.windowIs} ${range}.`);
      return;
    }
    const base = saved ?? EMPTY;
    const next = { ...draft };
    for (const f of BODY_FIELDS) {
      const v = base[f.key];
      next[f.key] = v > 0 ? String(v) : '';
    }
    setDraft(next);
    setActivity(base.activity);
    setNote(base.note);
    setForm(true);
  };

  const num = (raw: string): number => {
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : 0;
  };

  const save = () => {
    const kgNum = num(draft.kg);
    if (kgNum <= 0) {
      setNoticeOk(false);
      setNotice(STR.bodyCheck.needWeight);
      return;
    }
    if (!inWindow) onSpendTicket?.();
    onSave(monthKey, {
      kg: kgNum,
      smm: num(draft.smm),
      fatPct: num(draft.fatPct),
      bmi: num(draft.bmi),
      bmr: num(draft.bmr),
      activity,
      note: note.trim(),
      ts: Date.now(),
    });
    setForm(false);
    setNoticeOk(true);
    setNotice(STR.bodyCheck.saved);
  };

  // Xem trước calo khuyến nghị ngay khi đang nhập.
  const previewKcal = recommendedKcal({
    ...EMPTY,
    bmr: num(draft.bmr),
    activity,
  });

  return (
    <div className={`bodycheck${needsAttention ? ' attention' : ''}`}>
      {/* Bấm cả dòng để mở màn hình chi tiết */}
      <button
        type="button"
        className="bodycheck-head"
        onClick={() => setOpen(true)}
        aria-label={STR.bodyCheck.open}
      >
        <span className="bodycheck-title">
          {STR.bodyCheck.title}
          {needsAttention && <span className="bodycheck-alert" aria-hidden="true" />}
        </span>
        <span className="bodycheck-chevron" aria-hidden="true">
          ›
        </span>
      </button>

      {saved ? (
        <>
          <p className="bodycheck-info">
            <strong>{saved.kg} kg</strong>
            {saved.smm > 0 && ` · ${STR.bodyField.smm} ${saved.smm} kg (${smmPct(saved)}%)`}
            {saved.fatPct > 0 && ` · ${STR.bodyField.fatPct} ${saved.fatPct}%`}
            {saved.bmi > 0 && ` · BMI ${saved.bmi}`}
          </p>
          {recommended > 0 && (
            <p className="bodycheck-recommend">
              {STR.bodyCheck.recommend}: <strong>{recommended}</strong> {STR.kcalUnit}
              <em>
                ({saved.bmr} × {STR.bodyCheck.activityShort[saved.activity]})
              </em>
            </p>
          )}
          {saved.note && <p className="bodycheck-note">{saved.note}</p>}
        </>
      ) : (
        <p className="bodycheck-info muted">
          {inWindow
            ? `${STR.bodyCheck.dueNow} ${range}`
            : `${STR.bodyCheck.notYet} ${daysLeft} ${STR.bodyCheck.daysLeft}`}
        </p>
      )}

      {notice && !open && (
        <p className={`bodycheck-notice${noticeOk ? ' ok' : ''}`} role="status">
          {notice}
        </p>
      )}

      {/* ===== Màn hình chi tiết ===== */}
      {open &&
        createPortal(
          <div className="bodyscreen" role="dialog" aria-modal="true" aria-label={STR.bodyCheck.title}>
            <div className="dayscreen-bg" aria-hidden="true" />
            <div className="bodyscreen-body">
              <div className="bodyscreen-top">
                <span className="bodyscreen-title">{STR.bodyCheck.title}</span>
                <button
                  type="button"
                  className="dayscreen-close"
                  onClick={() => setOpen(false)}
                  aria-label={STR.bodyCheck.close}
                >
                  ×
                </button>
              </div>
              <p className="bodyscreen-hint">{STR.bodyCheck.screenHint}</p>

              {/* 1. Chỉ số cơ thể */}
              {saved ? (
                <section className="card bodyscreen-card">
                  <h3 className="card-title">{STR.bodyCheck.groupComposition}</h3>
                  <div className="energy-grid">
                    <div className="energy-cell">
                      <span>{STR.bodyField.kg}</span>
                      <strong>
                        {saved.kg} <em>kg</em>
                      </strong>
                    </div>
                    {saved.smm > 0 && (
                      <div className="energy-cell">
                        <span>{STR.bodyField.smm}</span>
                        <strong>
                          {saved.smm} <em>kg</em>
                        </strong>
                      </div>
                    )}
                    {saved.fatPct > 0 && (
                      <div className="energy-cell">
                        <span>{STR.bodyField.fatPct}</span>
                        <strong>
                          {saved.fatPct} <em>%</em>
                        </strong>
                      </div>
                    )}
                    {saved.bmi > 0 && (
                      <div className="energy-cell">
                        <span>{STR.bodyField.bmi}</span>
                        <strong>{saved.bmi}</strong>
                      </div>
                    )}
                    {saved.smm > 0 && (
                      <div className="energy-cell">
                        <span>{STR.bodyField.smm} %</span>
                        <strong>
                          {smmPct(saved)} <em>%</em>
                        </strong>
                      </div>
                    )}
                    {saved.bmr > 0 && (
                      <div className="energy-cell">
                        <span>{STR.bodyField.bmr}</span>
                        <strong>
                          {saved.bmr} <em>kcal</em>
                        </strong>
                      </div>
                    )}
                  </div>
                  {recommended > 0 && (
                    <p className="bodycheck-recommend">
                      {STR.bodyCheck.recommend}: <strong>{recommended}</strong> {STR.kcalUnit}
                      <em>
                        ({saved.bmr} × {STR.bodyCheck.activityShort[saved.activity]})
                      </em>
                    </p>
                  )}
                  {saved.note && <p className="bodycheck-note">{saved.note}</p>}
                  {saved.ts > 0 && (
                    <p className="muted bodyscreen-ts">
                      {STR.bodyCheck.updateAt} {fmtDate(new Date(saved.ts).toISOString().slice(0, 10))}
                    </p>
                  )}
                </section>
              ) : (
                <section className="card bodyscreen-card">
                  <p className="muted bodyscreen-empty">{STR.bodyCheck.noData}</p>
                </section>
              )}

              {/* 2. Năng lượng & thâm hụt */}
              <section className="card bodyscreen-card">
                <h3 className="card-title">{STR.energy.bodySection}</h3>
                {!plan?.ok ? (
                  <p className="muted bodyscreen-empty">{STR.energy.bodyNeedInfo}</p>
                ) : (
                  <>
                    <div className="energy-grid">
                      <div className="energy-cell">
                        <span>{STR.energy.current}</span>
                        <strong>
                          {kg} <em>kg</em>
                        </strong>
                      </div>
                      <div className="energy-cell">
                        <span>{STR.energy.bmr}</span>
                        <strong>
                          {plan.bmr} <em>kcal</em>
                        </strong>
                      </div>
                      <div className="energy-cell">
                        <span>{STR.energy.tdee}</span>
                        <strong>
                          {plan.tdee} <em>kcal</em>
                        </strong>
                      </div>
                      <div className="energy-cell accent">
                        <span>{STR.energy.target}</span>
                        <strong>
                          {plan.target} <em>kcal</em>
                        </strong>
                      </div>
                    </div>

                    <div className="energy-deficit">
                      <span className="energy-deficit-label">{STR.energy.deficitPick}</span>
                      <div className="energy-picks">
                        {DEFICIT_PICKS.map((v) => (
                          <button
                            key={v}
                            type="button"
                            className={`energy-pick${deficit === v ? ' active' : ''}`}
                            onClick={() => setDeficit(v)}
                            aria-pressed={deficit === v}
                          >
                            −{v}
                          </button>
                        ))}
                      </div>
                      <p className="muted energy-note">{STR.energy.safeNote}</p>
                    </div>

                    <div className="energy-speed">
                      <span>
                        {STR.energy.deficit}
                        <strong>−{plan.deficit} kcal</strong>
                      </span>
                      <span>
                        {STR.energy.speed}
                        <strong>
                          {plan.kgPerWeek.toFixed(2)} {STR.energy.perWeek}
                        </strong>
                      </span>
                    </div>

                    {avg != null && (
                      <p className="muted energy-note">
                        {STR.energy.avg4}: <strong>{avg} kg</strong>
                      </p>
                    )}

                    {forecast && (
                      <div className={`energy-goal${forecast.reached ? ' done' : ''}`}>
                        {forecast.reached ? (
                          <strong>{STR.energy.reached}</strong>
                        ) : (
                          <>
                            <span>
                              {STR.energy.toGoal} <strong>{forecast.toGo} kg</strong>
                            </span>
                            <span>
                              {STR.energy.eta}{' '}
                              <strong>
                                {forecast.etaKey ? fmtDate(forecast.etaKey) : STR.energy.noEta}
                              </strong>
                            </span>
                            <span className="energy-weeks">
                              ≈ {forecast.weeks} {STR.energy.weeks}
                            </span>
                          </>
                        )}
                      </div>
                    )}

                    {history.length > 0 && (
                      <ul className="energy-history">
                        {history.map((w) => (
                          <li key={w.weekKey}>
                            <span className="energy-week">{fmtDate(w.weekKey)}</span>
                            <span className="energy-kg">{w.kg} kg</span>
                            {w.delta != null && (
                              <span
                                className={`energy-delta ${
                                  w.delta < 0 ? 'down' : w.delta > 0 ? 'up' : ''
                                }`}
                              >
                                {w.delta < 0
                                  ? `▼ ${STR.energy.deltaDown} ${Math.abs(w.delta)}`
                                  : w.delta > 0
                                    ? `▲ ${STR.energy.deltaUp} ${w.delta}`
                                    : STR.energy.deltaFlat}
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
              </section>

              {/* 3. Nút cập nhật ở cuối trang */}
              {notice && (
                <p className={`bodycheck-notice${noticeOk ? ' ok' : ''}`} role="status">
                  {notice}
                </p>
              )}
              <button
                type="button"
                className={`btn bodyscreen-cta${canUpdate ? ' ready' : ' locked'}`}
                onClick={openForm}
                data-locked={!canUpdate}
              >
                {saved ? STR.bodyCheck.update : STR.bodyCheck.add}
              </button>
              {!inWindow && tickets > 0 && (
                <p className="muted bodyscreen-locked">{STR.bodyCheck.ticketUse(tickets)}</p>
              )}
              {!canUpdate && (
                <p className="muted bodyscreen-locked">
                  {STR.bodyCheck.notYet} {STR.bodyCheck.windowIs} {range}
                </p>
              )}
            </div>
          </div>,
          document.body,
        )}

      {/* ===== Form nhập ===== */}
      {form &&
        createPortal(
          <div
            className="bodycheck-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget) setForm(false);
            }}
          >
            <div className="bodycheck-panel" role="dialog" aria-modal="true">
              <div className="bodycheck-panel-head">
                <strong>{STR.bodyCheck.title}</strong>
                <button
                  type="button"
                  className="btn btn-icon"
                  onClick={() => setForm(false)}
                  aria-label={STR.bodyCheck.close}
                >
                  ×
                </button>
              </div>

              <p className="bodycheck-hint">{STR.bodyCheck.formHint}</p>

              {GROUPS.map((g) => (
                <div className="bc-group" key={g.key}>
                  <div className="bc-group-title">{g.label}</div>
                  <div className="bc-grid">
                    {BODY_FIELDS.filter((f) => f.group === g.key).map((f) => (
                      <label className="bc-field" key={f.key}>
                        <span>{STR.bodyField[f.key]}</span>
                        <span className="bc-input">
                          <input
                            type="number"
                            step={f.step}
                            inputMode="decimal"
                            value={draft[f.key]}
                            onChange={(e) =>
                              setDraft((prev) => ({ ...prev, [f.key]: e.target.value }))
                            }
                            placeholder={f.required ? 'bắt buộc' : '—'}
                            aria-required={f.required}
                          />
                          <em>{f.unit}</em>
                        </span>
                      </label>
                    ))}
                  </div>

                  {g.key === 'research' && (
                    <div className="bc-activity">
                      <div className="bc-group-title">{STR.bodyCheck.activity}</div>
                      <div className="bc-chips">
                        {ACTIVITY_FACTORS.map((a) => (
                          <button
                            key={a.key}
                            type="button"
                            className={`bc-pick${activity === a.key ? ' active' : ''}`}
                            onClick={() => setActivity(a.key)}
                            aria-pressed={activity === a.key}
                          >
                            {STR.bodyCheck.activityLevels[a.key]}
                            <em>×{a.factor}</em>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}

              <p className="bodycheck-recommend preview">
                {STR.bodyCheck.recommend}: <strong>{previewKcal || '—'}</strong> {STR.kcalUnit}
              </p>

              <label className="field">
                <span>{STR.bodyCheck.note}</span>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={STR.bodyCheck.notePlaceholder}
                />
              </label>

              <button type="button" className="btn btn-primary" onClick={save}>
                {STR.bodyCheck.save}
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
