import { memo, useState } from 'react';
import { MACRO_ROWS, gramsPer100Kcal, kcalFromGrams, splitKcal } from '../core/macros';
import { STR } from '../strings';

interface Props {
  /** Calo mục tiêu của ngày, dùng cho phần chia tỉ lệ. */
  targetKcal: number;
}

/** Tỉ lệ chia calo mặc định: đạm 30% / tinh bột 40% / béo 30%. */
const SPLITS = [
  { key: 'cut', prot: 30, carb: 40, fat: 30 },
  { key: 'hold', prot: 25, carb: 50, fat: 25 },
  { key: 'bulk', prot: 25, carb: 55, fat: 20 },
] as const;

type SplitKey = (typeof SPLITS)[number]['key'];

/**
 * Bảng đối chất dinh dưỡng: 1 g mỗi chất đốt ra bao nhiêu calo,
 * kèm quy đổi ngược và cách chia calo mục tiêu thành số gam.
 */
function MacroCard({ targetKcal }: Props) {
  const [grams, setGrams] = useState('100');
  const [splitKey, setSplitKey] = useState<SplitKey>('cut');

  const gramsNum = Number(grams);
  const valid = Number.isFinite(gramsNum) && gramsNum > 0;
  const split = SPLITS.find((s) => s.key === splitKey) ?? SPLITS[0];
  const portions = splitKcal(targetKcal, split);

  return (
    <section className="card macro-card">
      <h2 className="card-title">{STR.macros.title}</h2>
      <p className="muted macro-hint">{STR.macros.hint}</p>

      <div className="macro-table">
        <div className="macro-row macro-head">
          <span />
          <span>{STR.macros.gram}</span>
          <span>{STR.macros.per100}</span>
        </div>
        {MACRO_ROWS.map((r) => (
          <div className="macro-row" key={r.key}>
            <span className="macro-name">
              {STR.macros.row[r.key]}
              <em>{STR.macros.note[r.key]}</em>
              <em className="macro-eg">{STR.macros.example[r.key]}</em>
            </span>
            <span className="macro-kcal">
              <strong>{r.kcalPerG}</strong> {STR.kcalUnit}
            </span>
            <span className="macro-gram">{gramsPer100Kcal(r.kcalPerG)} g</span>
          </div>
        ))}
      </div>

      <label className="field macro-calc">
        <span>Tính thử: số gam chất</span>
        <input
          type="number"
          min={0}
          inputMode="decimal"
          value={grams}
          onChange={(e) => setGrams(e.target.value)}
          placeholder="g"
        />
      </label>
      <div className="macro-results">
        {MACRO_ROWS.slice(0, 3).map((r) => (
          <span className="macro-result" key={r.key}>
            {STR.macros.row[r.key].split(' ')[0]}{' '}
            <strong>{valid ? kcalFromGrams(gramsNum, r.kcalPerG) : 0}</strong> {STR.kcalUnit}
          </span>
        ))}
      </div>

      <div className="macro-split">
        <div className="macro-split-head">
          <strong>{STR.macros.splitTitle}</strong>
          <em>
            {targetKcal} {STR.kcalUnit}
          </em>
        </div>
        <div className="macro-split-picks">
          {SPLITS.map((s) => (
            <button
              key={s.key}
              type="button"
              className={`macro-pick${splitKey === s.key ? ' active' : ''}`}
              onClick={() => setSplitKey(s.key)}
              aria-pressed={splitKey === s.key}
            >
              {s.prot}/{s.carb}/{s.fat}
            </button>
          ))}
        </div>
        <div className="macro-split-out">
          <span>
            {STR.macros.row.prot.split(' ')[0]} <strong>{portions.prot} g</strong>
          </span>
          <span>
            {STR.macros.row.carb.split(' ')[0]} <strong>{portions.carb} g</strong>
          </span>
          <span>
            {STR.macros.row.fat.split(' ')[0]} <strong>{portions.fat} g</strong>
          </span>
        </div>
      </div>
    </section>
  );
}

/** memo: chỉ vẽ lại khi props đổi. */
export default memo(MacroCard);
