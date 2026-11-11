import { memo, useMemo, useState } from 'react';
import {
  FOOD_GROUPS,
  macrosFor,
  searchFoods,
  type Food,
  type FoodGroupId,
} from '../data/foods';
import { STR } from '../strings';

type Filter = FoodGroupId | 'all';

/**
 * Bảng thành phần thực phẩm: mỗi món có kcal, đạm, béo, tinh bột cho 100 g.
 * Bấm vào một món để đổi số gam và xem lại thành phần theo khối lượng đó.
 */
function FoodCard() {
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<Food | null>(null);
  const [grams, setGrams] = useState('100');

  const list = useMemo(() => {
    const base = query.trim() ? searchFoods(query) : FOOD_GROUPS.flatMap((g) => g.foods);
    if (filter === 'all') return base;
    const ids = new Set(FOOD_GROUPS.find((g) => g.id === filter)?.foods ?? []);
    return base.filter((f) => ids.has(f));
  }, [filter, query]);

  const gramsNum = Number(grams);
  const detail = picked ? macrosFor(picked, gramsNum) : null;

  const pick = (f: Food) => {
    setPicked(f);
    setGrams(f.unitG ? String(f.unitG) : '100');
  };

  return (
    <section className="card food-card">
      <h2 className="card-title">{STR.food.title}</h2>
      <p className="muted food-hint">{STR.food.hint}</p>

      <input
        className="food-search"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={STR.food.search}
        aria-label={STR.food.search}
      />

      <div className="food-filters">
        <button
          type="button"
          className={`food-chip${filter === 'all' ? ' active' : ''}`}
          onClick={() => setFilter('all')}
          aria-pressed={filter === 'all'}
        >
          {STR.food.all}
        </button>
        {FOOD_GROUPS.map((g) => (
          <button
            key={g.id}
            type="button"
            className={`food-chip${filter === g.id ? ' active' : ''}`}
            onClick={() => setFilter(g.id)}
            aria-pressed={filter === g.id}
          >
            {STR.food.group[g.id]}
          </button>
        ))}
      </div>

      {picked && detail && (
        <div className="food-detail">
          <div className="food-detail-head">
            <strong>{picked.name}</strong>
            <button
              type="button"
              className="food-detail-close"
              onClick={() => setPicked(null)}
              aria-label={STR.bodyCheck.close}
            >
              ×
            </button>
          </div>
          <label className="field food-grams">
            <span>{STR.food.grams}</span>
            <input
              type="number"
              min={0}
              inputMode="decimal"
              value={grams}
              onChange={(e) => setGrams(e.target.value)}
            />
          </label>
          <div className="food-detail-out">
            <span>
              {STR.food.col.kcal} <strong>{detail.kcal}</strong>
            </span>
            <span>
              {STR.food.col.prot} <strong>{detail.prot} g</strong>
            </span>
            <span>
              {STR.food.col.fat} <strong>{detail.fat} g</strong>
            </span>
            <span>
              {STR.food.col.carb} <strong>{detail.carb} g</strong>
            </span>
          </div>
        </div>
      )}

      <div className="food-table">
        <div className="food-row food-head">
          <span />
          <span>{STR.food.col.kcal}</span>
          <span>{STR.food.col.prot}</span>
          <span>{STR.food.col.fat}</span>
          <span>{STR.food.col.carb}</span>
        </div>
        {list.map((f) => (
          <button
            type="button"
            className={`food-row${picked?.name === f.name ? ' active' : ''}`}
            key={f.name}
            onClick={() => pick(f)}
          >
            <span className="food-name">
              {f.name}
              {f.unitG && (
                <em>
                  {STR.food.unit} {f.unitLabel} ≈ {f.unitG} g
                </em>
              )}
            </span>
            <span className="food-kcal">{f.kcal}</span>
            <span>{f.prot}</span>
            <span>{f.fat}</span>
            <span>{f.carb}</span>
          </button>
        ))}
        {list.length === 0 && <p className="muted food-empty">{STR.food.empty}</p>}
      </div>
    </section>
  );
}

/** memo: chỉ vẽ lại khi props đổi (không vẽ lại theo mỗi phím gõ ở thẻ khác). */
export default memo(FoodCard);
