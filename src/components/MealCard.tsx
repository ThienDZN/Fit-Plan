import { target } from '../core/formulas';
import type { Day, Settings } from '../core/types';
import FoodCard from './FoodCard';
import MacroCard from './MacroCard';
import { STR } from '../strings';

interface Props {
  day: Day;
  kg: number;
  settings: Settings;
  /** Calo nền: calo khuyến nghị từ "Tình trạng cơ thể", không có thì lấy settings.base. */
  baseKcal?: number;
}

export default function MealCard({ day, kg, settings, baseKcal }: Props) {
  const targetKcal = target(day, kg, settings, baseKcal);

  return (
    <section className="card">
      <h2 className="card-title">{STR.cards.meal}</h2>
      <p className="muted">
        {STR.meal.target}: {targetKcal} {STR.kcalUnit}
      </p>
      <MacroCard targetKcal={targetKcal} />
      <FoodCard />
    </section>
  );
}
