import { DEFAULTS } from '../config';
import { addDays, mondayOf, monthKey, parseDateKey } from './dates';
import { checkedInMonth, recommendedKcal } from './bodyCheck';
import { burn, nearestWeight, out, plan, stepGoalOf } from './formulas';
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

/** Ngày được tính vào chuỗi: đã chốt buổi tập/nghỉ hoặc đã chốt nhiệm vụ ngày. */
export function streakDay(day: Day | undefined): boolean {
  return dayKind(day) !== 'none' || day?.res != null;
}

/**
 * Chuỗi = số ngày liên tiếp trên lịch có chốt (streakDay), tính tới `todayKey`.
 * Hôm nay chưa chốt thì chuỗi tính tới hôm qua, để sáng mở app không thấy về 0.
 * Ngày bỏ trống làm đứt chuỗi; ngày đã dùng vé cứu thì giữ chuỗi nhưng không cộng.
 */
export function streakOf(store: Store, todayKey: string): Streak {
  const saved = new Set(store.shop?.streakSaves ?? []);
  let cursor = streakDay(store.days[todayKey]) ? todayKey : addDays(todayKey, -1);
  let current = 0;
  for (;;) {
    if (saved.has(cursor)) {
      // Ngày đã dùng vé cứu chuỗi: đi tiếp qua nó.
    } else if (streakDay(store.days[cursor])) {
      current++;
    } else {
      break;
    }
    cursor = addDays(cursor, -1);
  }

  let best = 0;
  const keys = Object.keys(store.days).filter((k) => k <= todayKey).sort();
  if (keys.length > 0) {
    let run = 0;
    for (let key = keys[0]; key <= todayKey; key = addDays(key, 1)) {
      if (saved.has(key)) continue;
      if (streakDay(store.days[key])) {
        run++;
        best = Math.max(best, run);
      } else {
        run = 0;
      }
    }
  }
  best = Math.max(best, current);
  return { current, best, next: STREAK_MILESTONES.find((m) => m > current) ?? null };
}

/** Thưởng chuỗi nhận mỗi ngày: chuỗi 10 → +1, …, chuỗi 50 trở lên → +5. */
export function streakBonus(run: number): number {
  return Math.min(5, Math.floor(run / 10));
}

/** Thưởng chuỗi hôm nay còn nhận được (0 nếu chưa đủ chuỗi hoặc đã nhận). */
export function streakClaimable(store: Store, todayKey: string): number {
  if (store.shop?.streakClaims?.[todayKey] != null) return 0;
  return streakBonus(streakOf(store, todayKey).current);
}

/**
 * Thưởng chuỗi theo luật cũ (trước bản 4.0): tự cộng mỗi ngày tập, nghỉ tối
 * đa 2 ngày liền. Chỉ dùng để chốt số dư lúc nâng cấp, chỉ tính các ngày < `before`.
 */
export function legacyStreakCrystals(store: Store, before: string): number {
  const keys = Object.keys(store.days).filter((k) => k < before).sort();
  if (keys.length === 0) return 0;
  const saved = new Set(store.shop?.streakSaves ?? []);
  const last = keys[keys.length - 1];
  let run = 0;
  let restRun = 0;
  let total = 0;
  for (let key = keys[0]; key <= last; key = addDays(key, 1)) {
    const kind = dayKind(store.days[key]);
    if (saved.has(key)) continue;
    if (kind === 'train') {
      run++;
      restRun = 0;
      total += streakBonus(run);
    } else if (kind === 'rest' && ++restRun <= 2) {
      // giữ chuỗi
    } else {
      run = 0;
      restRun = 0;
    }
  }
  return total;
}

/**
 * Ngày vừa làm đứt chuỗi mà còn cứu được bằng vé (trong 2 ngày gần đây và
 * cứu xong chuỗi dài hơn). Không có thì null.
 */
export function rescuableDay(store: Store, todayKey: string): string | null {
  const saved = new Set(store.shop?.streakSaves ?? []);
  let cursor = streakDay(store.days[todayKey]) ? todayKey : addDays(todayKey, -1);
  while (saved.has(cursor) || streakDay(store.days[cursor])) cursor = addDays(cursor, -1);
  if (cursor < addDays(todayKey, -2)) return null;
  const now = streakOf(store, todayKey).current;
  const shop = store.shop ?? { streakSaves: [] };
  const after = streakOf({ ...store, shop: { ...shop, streakSaves: [...saved, cursor] } } as Store, todayKey).current;
  return after > now ? cursor : null;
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

/** Nhiệm vụ hệ thống trong N ngày gần nhất và tác động lên cân nặng. */
export interface TaskImpact {
  days: number;
  /** Ngày đã chốt Nhiệm vụ hệ thống (có calo ăn). */
  logged: number;
  /** Ngày đạt nhiệm vụ. */
  passed: number;
  /** Tổng thâm hụt thực tế (tiêu hao − ăn vào) của các ngày đã chốt, kcal; âm = dư calo. */
  deficit: number;
  /** Cân nặng dự kiến thay đổi theo thâm hụt đó, kg (âm = giảm). */
  expectedKg: number;
  /** Cân thực tế thay đổi trong cùng khoảng (từ cân tuần), null nếu chưa đủ 2 lần cân. */
  actualKg: number | null;
  /** Bước chân trung bình của những ngày có nhập bước. */
  avgSteps: number;
  /** Số ngày đạt mục tiêu bước chân. */
  stepDays: number;
  stepGoal: number;
}

export function taskImpact(store: Store, todayKey: string, days: number): TaskImpact {
  const startKey = addDays(todayKey, -(days - 1));
  const stepGoal = stepGoalOf(store.settings);
  let logged = 0;
  let passed = 0;
  let deficit = 0;
  let stepSum = 0;
  let stepCount = 0;
  let stepDays = 0;
  for (let i = 0; i < days; i++) {
    const key = addDays(startKey, i);
    const day = store.days[key];
    if (!day) continue;
    if (day.res != null && day.eat > 0) {
      logged++;
      if (day.res === 'ok') passed++;
      deficit += out(day, kgForDay(store, key), store.settings, baseKcalFor(store, key)) - day.eat;
    }
    if (day.steps != null && day.steps > 0) {
      stepSum += day.steps;
      stepCount++;
      if (day.steps >= stepGoal) stepDays++;
    }
  }

  // Cân tuần nằm trong khoảng (tính cả tuần chứa ngày đầu).
  const weekKeys = Object.keys(store.weights)
    .filter((k) => k >= mondayOf(startKey) && k <= todayKey)
    .sort();
  const actualKg =
    weekKeys.length >= 2
      ? Math.round((store.weights[weekKeys[weekKeys.length - 1]] - store.weights[weekKeys[0]]) * 10) / 10
      : null;

  return {
    days,
    logged,
    passed,
    deficit: Math.round(deficit),
    expectedKg: -Math.round((deficit / DEFAULTS.kcalPerKg) * 100) / 100,
    actualKg,
    avgSteps: stepCount ? Math.round(stepSum / stepCount) : 0,
    stepDays,
    stepGoal,
  };
}
