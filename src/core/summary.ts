import { DEFAULTS } from '../config';
import { addDays, monthKey, parseDateKey } from './dates';
import { checkedInMonth, recommendedKcal } from './bodyCheck';
import { burn, nearestWeight, out, plan } from './formulas';
import type { Day, Store } from './types';
import { weightAdvice, type WeightAdvice } from './weight';

/**
 * Cân nặng dùng để tính calo đốt của một ngày.
 *
 * Thứ tự ưu tiên:
 *  1. Cân nặng InBody của tháng đó — đo bằng máy, tin cậy nhất.
 *  2. Cân tuần gần nhất không muộn hơn ngày đang xét.
 *  3. 78 kg mặc định (DEFAULTS.pw).
 *
 * Trước đây chỉ dùng bước 2 nên người có InBody nhưng chưa nhập cân
 * tuần vẫn bị tính bằng số mặc định.
 */
export function kgForDay(store: Store, dateKey: string): number {
  const check = checkedInMonth(store.bodyChecks, dateKey);
  if (check && check.kg > 0) return check.kg;
  return nearestWeight(store.weights, dateKey, DEFAULTS.pw);
}

/**
 * Calo nền dùng để tính thâm hụt.
 * Nếu tháng đó đã nhập BMR trong "Tình trạng cơ thể" thì lấy calo khuyến nghị
 * (BMR × mức vận động); chưa nhập thì dùng số nền trong Cài đặt.
 */
export function baseKcalFor(store: Store, dateKey: string): number {
  const rec = recommendedKcal(checkedInMonth(store.bodyChecks, dateKey));
  return rec > 0 ? rec : store.settings.base;
}

/**
 * Tạ của buổi tập cùng loại gần nhất trước `dateKey` (tuỳ chọn theo buổi chính/phụ),
 * dùng cho lựa chọn "Giữ nguyên tạ với buổi trước".
 */
export function lastWeightFor(
  store: Store,
  dateKey: string,
  activityId: number,
  sessionIndex = 0,
): number | null {
  const keys = Object.keys(store.days)
    .filter((k) => k < dateKey)
    .sort()
    .reverse();
  for (const k of keys) {
    const s = store.days[k]?.ss?.[sessionIndex];
    if (s && s.a === activityId && typeof s.weightKg === 'number') return s.weightKg;
  }
  return null;
}

/** Số ngày đã tập trong tháng: có báo cáo cuối ngày và có buổi tập thật. */
export function trainedOn(day: Day, kg: number): boolean {
  return day.res != null && plan(day, kg) > 0;
}

export function burnForDay(store: Store, dateKey: string, day: Day): number {
  return burn(day, kgForDay(store, dateKey));
}

export function totalBurn(store: Store): number {
  return Math.round(
    Object.entries(store.days).reduce((sum, [k, d]) => sum + burnForDay(store, k, d), 0),
  );
}

export interface WeekSummary {
  burn: number;
  passDays: number;
}

export function weekSummary(store: Store, mondayKey: string): WeekSummary {
  let burnSum = 0;
  let pass = 0;
  for (let i = 0; i < 7; i++) {
    const key = addDays(mondayKey, i);
    const day = store.days[key];
    if (!day) continue;
    burnSum += burnForDay(store, key, day);
    if (day.res === 'ok') pass++;
  }
  return { burn: Math.round(burnSum), passDays: pass };
}

export interface MonthSummary {
  burn: number;
  workDays: number;
  totalOut: number;
  deficit: number;
  fatKg: number;
  passDays: number;
  /** Calo đốt thành công: chỉ tính những ngày đã chốt Đạt. */
  passBurn: number;
}

export function monthSummary(store: Store, year: number, monthIndex: number): MonthSummary {
  const prefix = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
  let burnSum = 0;
  let workDays = 0;
  let totalOut = 0;
  let deficit = 0;
  let pass = 0;
  /** Calo đốt của những ngày đã chốt Đạt. */
  let passBurn = 0;

  for (const [k, d] of Object.entries(store.days)) {
    if (monthKey(k) !== prefix) continue;
    if (trainedOn(d, kgForDay(store, k))) workDays++;
    const dayBurn = burnForDay(store, k, d);
    burnSum += dayBurn;
    if (d.res === 'ok') passBurn += dayBurn;
    if (d.eat > 0) {
      const o = out(d, kgForDay(store, k), store.settings, baseKcalFor(store, k));
      totalOut += o;
      deficit += o - d.eat;
    }
    if (d.res === 'ok') pass++;
  }

  return {
    burn: Math.round(burnSum),
    workDays,
    totalOut: Math.round(totalOut),
    deficit: Math.round(deficit),
    fatKg: deficit / DEFAULTS.kcalPerKg,
    passDays: pass,
    passBurn: Math.round(passBurn),
  };
}

export function weeksBetween(a: string, b: string): number {
  const da = parseDateKey(a).getTime();
  const db = parseDateKey(b).getTime();
  return Math.round((db - da) / (7 * 24 * 60 * 60 * 1000));
}

export function trendAdvice(weights: Record<string, number>): WeightAdvice | null {
  const entries = Object.entries(weights).sort(([a], [b]) => a.localeCompare(b));
  if (entries.length < 2) return null;
  const [prevKey, prevKg] = entries[entries.length - 2];
  const [currKey, currKg] = entries[entries.length - 1];
  const weeks = weeksBetween(prevKey, currKey);
  if (weeks <= 0) return null;
  return weightAdvice(prevKg, currKg, weeks);
}

export function shortDate(dateKey: string): string {
  const d = parseDateKey(dateKey);
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

export function weekRangeLabel(mondayKey: string): string {
  return `${shortDate(mondayKey)} – ${shortDate(addDays(mondayKey, 6))}`;
}
