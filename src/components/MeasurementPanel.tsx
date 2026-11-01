import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { RANGES, muscleConflict, navyFatPct, round1 } from '../core/body';
import type { Measurement } from '../core/types';
import { STR } from '../strings';
import { savePhoto } from '../storage/photos';

interface Props {
  /** Khoá ngày mặc định cho lần đo mới. */
  dateKey: string;
  /** Bản ghi đang sửa, null nếu thêm mới. */
  initial: Measurement | null;
  /** Số đo gần nhất, để điền sẵn khi thêm bản ghi mới. */
  last?: Measurement | null;
  onSave: (m: Measurement) => void;
  onDelete?: (date: string) => void;
  onClose: () => void;
}

type NumKey =
  | 'weight' | 'bodyFatPct' | 'muscleKg' | 'musclePct' | 'waterPct'
  | 'visceralFat' | 'boneKg' | 'bmr'
  | 'waist' | 'chest' | 'hip' | 'neck' | 'armFlexed' | 'thigh' | 'calf';

interface Field {
  key: NumKey;
  label: string;
  unit: string;
  /** Chỉ cân nặng là bắt buộc. */
  required?: boolean;
  /** Khoảng hợp lệ, bỏ trống thì không kiểm. */
  range?: readonly [number, number];
  group: 'composition' | 'circumference';
}

const FIELDS: Field[] = [
  { key: 'weight', label: STR.measure.weight, unit: 'kg', required: true, range: RANGES.weight, group: 'composition' },
  { key: 'bodyFatPct', label: STR.measure.bodyFatPct, unit: '%', range: RANGES.fatPct, group: 'composition' },
  { key: 'muscleKg', label: STR.measure.muscleKg, unit: 'kg', range: RANGES.muscleKg, group: 'composition' },
  { key: 'musclePct', label: STR.measure.musclePct, unit: '%', group: 'composition' },
  { key: 'waterPct', label: STR.measure.waterPct, unit: '%', group: 'composition' },
  { key: 'visceralFat', label: STR.measure.visceralFat, unit: '', group: 'composition' },
  { key: 'boneKg', label: STR.measure.boneKg, unit: 'kg', group: 'composition' },
  { key: 'bmr', label: STR.measure.bmr, unit: 'kcal', group: 'composition' },
  { key: 'waist', label: STR.measure.waist, unit: 'cm', range: RANGES.waist, group: 'circumference' },
  { key: 'chest', label: STR.measure.chest, unit: 'cm', range: RANGES.chest, group: 'circumference' },
  { key: 'hip', label: STR.measure.hip, unit: 'cm', range: RANGES.hip, group: 'circumference' },
  { key: 'neck', label: STR.measure.neck, unit: 'cm', range: RANGES.neck, group: 'circumference' },
  { key: 'armFlexed', label: STR.measure.armFlexed, unit: 'cm', range: RANGES.armFlexed, group: 'circumference' },
  { key: 'thigh', label: STR.measure.thigh, unit: 'cm', range: RANGES.thigh, group: 'circumference' },
  { key: 'calf', label: STR.measure.calf, unit: 'cm', range: RANGES.calf, group: 'circumference' },
];

export default function MeasurementPanel({ dateKey, initial, last, onSave, onDelete, onClose }: Props) {
  const [date, setDate] = useState(initial?.date ?? dateKey);
  const [source, setSource] = useState<Measurement['source']>(initial?.source ?? 'manual');
  const [note, setNote] = useState(initial?.note ?? '');
  const [raw, setRaw] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    for (const f of FIELDS) {
      // Bản ghi đang sửa thì lấy đúng số của nó; thêm mới thì điền sẵn
      // số gần nhất cho nhanh, người dùng chỉ cần sửa chỗ thay đổi.
      const v = (initial ?? last)?.[f.key];
      out[f.key] = v != null && v > 0 ? String(v) : '';
    }
    return out;
  });
  const [photoId, setPhotoId] = useState<string | undefined>(initial?.photoId);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const nums = useMemo(() => {
    const out: Partial<Record<NumKey, number>> = {};
    for (const f of FIELDS) {
      const v = Number(raw[f.key]);
      if (raw[f.key] !== '' && Number.isFinite(v) && v > 0) out[f.key] = v;
    }
    return out;
  }, [raw]);

  /** Lỗi theo từng ô, hiện ngay dưới ô đó. */
  const fieldErrors = useMemo(() => {
    const out: Partial<Record<NumKey, string>> = {};
    for (const f of FIELDS) {
      const v = nums[f.key];
      if (v == null) continue;
      if (f.range && (v < f.range[0] || v > f.range[1])) {
        out[f.key] = `${f.range[0]}–${f.range[1]} ${f.unit}`.trim();
      }
    }
    return out;
  }, [nums]);

  const conflict = useMemo(
    () => muscleConflict(nums.weight ?? 0, nums.muscleKg, nums.musclePct),
    [nums],
  );

  const navy = useMemo(
    () => navyFatPct(nums.waist, nums.neck, Number(raw.heightCm ?? 0) || undefined),
    [nums, raw.heightCm],
  );

  async function pickPhoto(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const id = await savePhoto(date, file);
      setPhotoId(id);
    } catch {
      setError(STR.measure.photoFail);
    } finally {
      setBusy(false);
    }
  }

  function submit() {
    if (nums.weight == null) {
      setError(STR.measure.needWeight);
      return;
    }
    if (Object.keys(fieldErrors).length > 0) {
      setError(STR.measure.fixErrors);
      return;
    }
    setError(null);
    onSave({
      date,
      source,
      weight: nums.weight,
      bodyFatPct: nums.bodyFatPct,
      muscleKg: nums.muscleKg,
      musclePct: nums.musclePct,
      waterPct: nums.waterPct,
      visceralFat: nums.visceralFat,
      boneKg: nums.boneKg,
      bmr: nums.bmr,
      waist: nums.waist,
      chest: nums.chest,
      hip: nums.hip,
      neck: nums.neck,
      armFlexed: nums.armFlexed,
      thigh: nums.thigh,
      calf: nums.calf,
      note: note.trim() || undefined,
      photoId,
    });
  }

  return createPortal(
    <div className="mpanel-overlay" role="dialog" aria-modal="true" aria-label={STR.measure.title}>
      <div className="mpanel">
        <header className="mpanel-head">
          <h2>{STR.measure.title}</h2>
          <button type="button" className="mpanel-close" onClick={onClose} aria-label={STR.measure.close}>
            ✕
          </button>
        </header>

        <div className="mpanel-body">
          <label className="mfield">
            <span>{STR.measure.date}</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>

          <div className="mfield">
            <span>{STR.measure.source}</span>
            <div className="seg-mode seg-compact">
              {(['scale', 'manual', 'estimate'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  className={source === s ? 'active' : ''}
                  aria-pressed={source === s}
                  onClick={() => setSource(s)}
                >
                  {s === 'scale' ? STR.measure.sourceScale : s === 'manual' ? STR.measure.sourceManual : STR.measure.sourceEstimate}
                </button>
              ))}
            </div>
          </div>

          <h3 className="mgroup">{STR.measure.groupComposition}</h3>
          <div className="mgrid">
            {FIELDS.filter((f) => f.group === 'composition').map((f) => (
              <NumInput
                key={f.key}
                field={f}
                value={raw[f.key]}
                error={fieldErrors[f.key]}
                onChange={(v) => setRaw((p) => ({ ...p, [f.key]: v }))}
              />
            ))}
          </div>

          <h3 className="mgroup">{STR.measure.groupCircumference}</h3>
          <p className="mhint">{STR.measure.circHint}</p>
          <div className="mgrid">
            {FIELDS.filter((f) => f.group === 'circumference').map((f) => (
              <NumInput
                key={f.key}
                field={f}
                value={raw[f.key]}
                error={fieldErrors[f.key]}
                onChange={(v) => setRaw((p) => ({ ...p, [f.key]: v }))}
              />
            ))}
          </div>

          {conflict && <p className="mwarn">{conflict}</p>}

          {navy > 0 && (
            <p className="mhint">
              {STR.measure.navyCheck} <strong>{round1(navy)}%</strong> · {STR.measure.navyNote}
            </p>
          )}

          <label className="mfield">
            <span>{STR.measure.note}</span>
            <input
              type="text"
              value={note}
              placeholder={STR.measure.notePlaceholder}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>

          <label className="mfield">
            <span>{STR.measure.photo}</span>
            <input
              type="file"
              accept="image/*"
              disabled={busy}
              onChange={(e) => void pickPhoto(e.target.files?.[0])}
            />
          </label>
          <p className="mhint">{photoId ? STR.measure.photoSaved : STR.measure.photoLocal}</p>

          {error && <p className="merror">{error}</p>}
        </div>

        <footer className="mpanel-foot">
          {initial && onDelete && (
            <button type="button" className="btn btn-ghost btn-danger" onClick={() => onDelete(initial.date)}>
              {STR.measure.delete}
            </button>
          )}
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {STR.measure.cancel}
          </button>
          <button type="button" className="btn btn-primary" onClick={submit}>
            {STR.measure.save}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}

function NumInput({
  field,
  value,
  error,
  onChange,
}: {
  field: Field;
  value: string;
  error?: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className={`mfield${error ? ' has-error' : ''}`}>
      <span>
        {field.label}
        {field.required && <em className="mreq"> *</em>}
      </span>
      <span className="minput">
        <input
          type="number"
          inputMode="decimal"
          min={0}
          value={value}
          placeholder="—"
          onChange={(e) => onChange(e.target.value)}
        />
        {field.unit && <em>{field.unit}</em>}
      </span>
      {error && <em className="merr-text">{error}</em>}
    </label>
  );
}
