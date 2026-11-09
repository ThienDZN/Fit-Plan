import { DEFAULTS } from '../config';
import { addDays, mondayOf, monthKey, parseDateKey } from './dates';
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

/** Ngày đã chốt buổi tập ('train'), đã chốt nghỉ ('rest') hay bỏ trống ('none'). */
export type DayKind = 'train' | 'rest' | 'none';

export function dayKind(day: Day | undefined): DayKind {
  if (!day?.work) return 'none';
  return day.ss.some((s) => s.a !== 0 && s.min > 0) ? 'train' : 'rest';
}

/** Mốc chuỗi kỷ luật (ngày) để mở huy hiệu mới. */
export const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100];

export interface Streak {
  current: number;
  best: number;
  /** Mốc kế tiếp, null nếu đã qua mọi mốc. */
  next: number | null;
}

/**
 * Chuỗi ngày tập liên tiếp tính tới `todayKey`. Hôm nay chưa chốt thì
 * chuỗi tính tới hôm qua, để sáng mở app không thấy chuỗi về 0.
 */
export function streakOf(store: Store, todayKey: string): Streak {
  let cursor = dayKind(store.days[todayKey]) === 'none' ? addDays(todayKey, -1) : todayKey;
  let current = 0;
  while (dayKind(store.days[cursor]) === 'train') {
    current++;
    cursor = addDays(cursor, -1);
  }

  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const key of Object.keys(store.days).sort()) {
    if (key > todayKey) break;
    if (dayKind(store.days[key]) === 'train') {
      run = prev != null && addDays(prev, 1) === key ? run + 1 : 1;
      prev = key;
      best = Math.max(best, run);
    } else {
      run = 0;
      prev = null;
    }
  }
  best = Math.max(best, current);
  return { current, best, next: STREAK_MILESTONES.find((m) => m > current) ?? null };
}

export interface WeekTally {
  trained: number;
  rested: number;
  missed: number;
  burn: number;
}

export function weekTally(store: Store, mondayKey: string): WeekTally {
  let trained = 0;
  let rested = 0;
  let missed = 0;
  let total = 0;
  for (let i = 0; i < 7; i++) {
    const key = addDays(mondayKey, i);
    const day = store.days[key];
    const kind = dayKind(day);
    if (kind === 'train') trained++;
    else if (kind === 'rest') rested++;
    else missed++;
    if (day) total += burnForDay(store, key, day);
  }
  return { trained, rested, missed, burn: Math.round(total) };
}

export interface WeekRecap extends WeekTally {
  monday: string;
  /** Số buổi tập của tuần trước nữa, để so sánh. */
  trainedBefore: number;
  /** Chênh cân so với tuần trước nữa (kg), null nếu thiếu số cân. */
  weightDelta: number | null;
}

/** Tóm tắt tuần trước (tuần liền trước tuần chứa `todayKey`). */
export function lastWeekRecap(store: Store, todayKey: string): WeekRecap {
  const monday = addDays(mondayOf(todayKey), -7);
  const before = addDays(monday, -7);
  const tally = weekTally(store, monday);
  const w = store.weights[monday];
  const wBefore = store.weights[before];
  return {
    monday,
    ...tally,
    trainedBefore: weekTally(store, before).trained,
    weightDelta: w != null && wBefore != null ? Math.round((w - wBefore) * 10) / 10 : null,
  };
}
