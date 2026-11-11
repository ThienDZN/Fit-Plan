import { out, plan, stepGoalOf } from './formulas';
import type { Day, Settings } from './types';

/** Các nhiệm vụ ngày. Mỗi nhiệm vụ hoàn thành được 1–3 tinh thạch khi chốt ngày. */
export type TaskId = 'train' | 'kcal' | 'steps' | 'prot' | 'sugar' | 'oil';

export interface DailyTask {
  id: TaskId;
  reward: number;
}

export const DAILY_TASKS: readonly DailyTask[] = [
  { id: 'train', reward: 3 },
  { id: 'kcal', reward: 3 },
  { id: 'steps', reward: 2 },
  { id: 'prot', reward: 2 },
  { id: 'sugar', reward: 2 },
  { id: 'oil', reward: 1 },
];

export interface TaskCheck {
  id: TaskId;
  reward: number;
  /** Nhiệm vụ có áp dụng cho ngày này không (ngày nghỉ thì không có nhiệm vụ tập). */
  applies: boolean;
  done: boolean;
}

/**
 * Chấm từng nhiệm vụ của một ngày.
 * Ăn uống: chỉ cần ăn ít hơn calo tiêu hao cả ngày (calo nền + tập + bước chân),
 * thâm hụt nhiều hay ít không quan trọng.
 */
export function checkTasks(day: Day, kg: number, settings: Settings, baseKcal?: number): TaskCheck[] {
  const p = plan(day, kg);
  const logged = day.eat > 0;
  const outKcal = out(day, kg, settings, baseKcal);
  const result: Record<TaskId, { applies: boolean; done: boolean }> = {
    train: { applies: p > 0, done: p > 0 && day.work },
    kcal: { applies: true, done: logged && day.eat < outKcal },
    // Ngày cũ chưa có ô bước chân (steps undefined) thì không có nhiệm vụ này.
    steps: { applies: day.steps != null, done: day.steps != null && day.steps >= stepGoalOf(settings) },
    prot: { applies: true, done: day.prot >= settings.protMin },
    sugar: { applies: true, done: logged && day.sugar <= settings.sug },
    oil: { applies: true, done: logged && day.oil !== 'high' },
  };
  return DAILY_TASKS.map((t) => ({ ...t, ...result[t.id] }));
}

/** Tinh thạch của một ngày đã chốt: cộng thưởng các nhiệm vụ hoàn thành. */
export function taskCrystals(day: Day, kg: number, settings: Settings, baseKcal?: number): number {
  if (day.res == null) return 0;
  return checkTasks(day, kg, settings, baseKcal).reduce((n, t) => n + (t.done ? t.reward : 0), 0);
}
