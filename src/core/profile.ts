import { mifflinStJeor } from './body';
import { activityFactor, monthKeyOf } from './bodyCheck';
import { mondayOf, todayKey } from './dates';
import type { ActivityLevel, Gender, Store } from './types';

/** Thông tin cơ thể ban đầu người dùng tự nhập. */
export interface ProfileInput {
  gender: Gender;
  age: number;
  heightCm: number;
  weight: number;
  goalWeight: number;
  activity: ActivityLevel;
}

const hasWeight = (store: Store): boolean =>
  Object.values(store.bodyChecks).some((c) => c && c.kg > 0) ||
  store.measurements.some((m) => m.weight > 0) ||
  Object.values(store.weights).some((w) => w > 0);

/** Chưa có đủ thông tin để tính calo: app bắt nhập trước khi dùng. */
export function needsProfile(store: Store): boolean {
  const s = store.settings;
  return !(s.heightCm && s.heightCm > 0) || !(s.age && s.age > 0) || !s.gender || !hasWeight(store);
}

export function validProfile(p: ProfileInput): boolean {
  return (
    p.age >= 10 &&
    p.age <= 100 &&
    p.heightCm >= 100 &&
    p.heightCm <= 250 &&
    p.weight >= 30 &&
    p.weight <= 300 &&
    p.goalWeight >= 30 &&
    p.goalWeight <= 300
  );
}

/** Ghi thông tin ban đầu: cài đặt, mục tiêu, cân nặng tháng này và lần đo đầu tiên. */
export function applyProfile(store: Store, p: ProfileInput, today: string = todayKey()): Store {
  const bmr = Math.round(mifflinStJeor(p.weight, p.heightCm, p.age, p.gender));
  const bmi = Math.round((p.weight / (p.heightCm / 100) ** 2) * 10) / 10;
  const month = monthKeyOf(today);
  return {
    ...store,
    settings: {
      ...store.settings,
      gender: p.gender,
      age: p.age,
      heightCm: p.heightCm,
      activity: p.activity,
      goal: p.goalWeight,
      base: Math.round(bmr * activityFactor(p.activity)),
    },
    goal: { ...store.goal, weight: p.goalWeight },
    weights: { ...store.weights, [mondayOf(today)]: p.weight },
    bodyChecks: {
      ...store.bodyChecks,
      [month]: {
        kg: p.weight,
        smm: 0,
        fatPct: 0,
        bmi,
        bmr,
        activity: p.activity,
        note: '',
        ts: Date.now(),
      },
    },
    measurements: [
      ...store.measurements.filter((m) => m.date !== today),
      { date: today, source: 'manual' as const, weight: p.weight, bmr },
    ].sort((a, b) => (a.date < b.date ? -1 : 1)),
  };
}
