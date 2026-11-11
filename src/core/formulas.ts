import { DEFAULTS, intensityByLv, activityById } from '../config';
import type { Day, Session, Settings } from './types';

export function intensityFactor(lv: number): number {
  return intensityByLv(lv)?.factor ?? 1;
}

export function sessionKcal(s: Session, kg: number): number {
  const a = activityById(s.a);
  if (!a) return 0;
  return a.met * kg * (s.min / 60) * intensityFactor(s.lv);
}

export function plan(day: Day, kg: number): number {
  return Math.round(day.ss.reduce((sum, s) => sum + sessionKcal(s, kg), 0));
}

/** kcal đốt từ bước chân (ròng, ngoài calo nền). */
export function stepsKcal(steps: number | undefined, kg: number): number {
  if (!steps || !(steps > 0)) return 0;
  return Math.round(steps * kg * DEFAULTS.kcalPerStepKg);
}

/** Calo đốt thêm trong ngày: buổi tập đã xác nhận + bước chân. */
export function burn(day: Day, kg: number): number {
  return (day.work ? plan(day, kg) : 0) + stepsKcal(day.steps, kg);
}

export function stepGoalOf(settings: Settings): number {
  return settings.stepGoal && settings.stepGoal > 0 ? settings.stepGoal : DEFAULTS.stepGoal;
}

export function target(day: Day, kg: number, settings: Settings, baseKcal?: number): number {
  return (baseKcal ?? settings.base) + plan(day, kg) - settings.def;
}

export function out(day: Day, kg: number, settings: Settings, baseKcal?: number): number {
  return (baseKcal ?? settings.base) + burn(day, kg);
}

export function diff(day: Day, kg: number, settings: Settings, baseKcal?: number): number {
  return day.eat - out(day, kg, settings, baseKcal);
}

// Cân nặng gần nhất: tìm khóa tuần (thứ Hai) lớn nhất <= todayKey, nếu không có thì PW.
export function nearestWeight(
  weights: Record<string, number>,
  todayKey: string,
  fallback: number = DEFAULTS.pw,
): number {
  const keys = Object.keys(weights)
    .filter((k) => k <= todayKey)
    .sort();
  const latest = keys[keys.length - 1];
  if (latest == null) return fallback;
  const v = weights[latest];
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}
