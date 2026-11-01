import { DEFAULTS } from '../config';
import type { ActivityLevel, Gender, Settings } from './types';

/**
 * Ước tính nhu cầu năng lượng và mức thâm hụt.
 *
 * BMR theo Mifflin-St Jeor:
 *   nam:   10×kg + 6.25×cm − 5×tuổi + 5
 *   nữ:    10×kg + 6.25×cm − 5×tuổi − 161
 * TDEE = BMR × hệ số vận động.
 */

/** Hệ số vận động theo mức sinh hoạt (không tính buổi tập trong app). */
export const TDEE_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  veryActive: 1.9,
};

export const DEFAULT_ACTIVITY: ActivityLevel = 'light';

export interface TdeeInput {
  kg: number;
  heightCm: number;
  age: number;
  gender: Gender;
  activity: ActivityLevel;
}

export interface TdeeResult {
  bmr: number;
  tdee: number;
  /** Calo mục tiêu mỗi ngày sau khi trừ thâm hụt. */
  target: number;
  /** Thâm hụt thực tế sau khi làm tròn, kcal/ngày. */
  deficit: number;
  /** kg/tuần ước tính từ mức thâm hụt. */
  kgPerWeek: number;
  /** Có đủ dữ liệu để tính không. */
  ok: boolean;
}

/** BMR theo Mifflin-St Jeor. Trả 0 nếu thiếu dữ liệu. */
export function bmrOf(kg: number, heightCm: number, age: number, gender: Gender): number {
  if (!(kg > 0) || !(heightCm > 0) || !(age > 0)) return 0;
  const base = 10 * kg + 6.25 * heightCm - 5 * age;
  return Math.round(gender === 'female' ? base - 161 : base + 5);
}

/** TDEE = BMR × hệ số vận động. */
export function tdeeOf(input: TdeeInput): number {
  const bmr = bmrOf(input.kg, input.heightCm, input.age, input.gender);
  if (bmr <= 0) return 0;
  return Math.round(bmr * TDEE_FACTORS[input.activity]);
}

/**
 * Tính đủ bộ: BMR, TDEE, calo mục tiêu và tốc độ giảm cân dự kiến.
 * `deficit` là mức thâm hụt mong muốn (kcal/ngày).
 */
export function energyPlan(input: TdeeInput, deficit: number): TdeeResult {
  const bmr = bmrOf(input.kg, input.heightCm, input.age, input.gender);
  const tdee = bmr > 0 ? Math.round(bmr * TDEE_FACTORS[input.activity]) : 0;
  const safeDeficit = Math.max(0, Math.round(deficit));
  const target = tdee > 0 ? Math.max(1000, tdee - safeDeficit) : 0;
  const realDeficit = tdee > 0 ? tdee - target : 0;
  return {
    bmr,
    tdee,
    target,
    deficit: realDeficit,
    kgPerWeek: realDeficit > 0 ? realDeficit * 7 / DEFAULTS.kcalPerKg : 0,
    ok: tdee > 0,
  };
}

/** Đọc thông số từ Settings, trả null nếu chưa đủ chiều cao/tuổi. */
export function tdeeInputFrom(settings: Settings, kg: number): TdeeInput | null {
  const heightCm = settings.heightCm ?? 0;
  const age = settings.age ?? 0;
  if (!(heightCm > 0) || !(age > 0)) return null;
  return {
    kg,
    heightCm,
    age,
    gender: settings.gender ?? 'male',
    activity: settings.activity ?? DEFAULT_ACTIVITY,
  };
}

export interface GoalForecast {
  /** Số kg còn phải giảm. */
  toGo: number;
  /** Số tuần dự kiến, làm tròn 1 chữ số. */
  weeks: number;
  /** Ngày dự kiến đạt mục tiêu (null nếu không tính được). */
  etaKey: string | null;
  /** Đã đạt mục tiêu chưa. */
  reached: boolean;
}

/**
 * Dự báo ngày về đích theo tốc độ giảm hiện tại.
 * `todayKey` dạng YYYY-MM-DD.
 */
export function forecastGoal(
  kg: number,
  goalKg: number,
  kgPerWeek: number,
  todayKey: string,
): GoalForecast {
  const toGo = Math.round((kg - goalKg) * 10) / 10;
  if (toGo <= 0) return { toGo: 0, weeks: 0, etaKey: todayKey, reached: true };
  if (!(kgPerWeek > 0)) return { toGo, weeks: Infinity, etaKey: null, reached: false };

  const weeks = Math.round((toGo / kgPerWeek) * 10) / 10;
  const days = Math.round(weeks * 7);
  const d = new Date(`${todayKey}T00:00:00`);
  d.setDate(d.getDate() + days);
  const etaKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
  return { toGo, weeks, etaKey, reached: false };
}

/**
 * Cân nặng trung bình các tuần đã ghi, dùng để điều chỉnh chế độ ăn.
 * Trả về danh sách đã sắp xếp tăng dần theo tuần.
 */
export interface WeeklyWeight {
  weekKey: string;
  kg: number;
  /** Chênh so với tuần trước đó (âm = giảm). */
  delta: number | null;
}

export function weeklyWeights(weights: Record<string, number>): WeeklyWeight[] {
  const entries = Object.entries(weights)
    .filter(([, v]) => typeof v === 'number' && Number.isFinite(v) && v > 0)
    .sort(([a], [b]) => a.localeCompare(b));
  return entries.map(([weekKey, kg], i) => ({
    weekKey,
    kg,
    delta: i === 0 ? null : Math.round((kg - entries[i - 1][1]) * 10) / 10,
  }));
}

/**
 * Cân nặng trung bình theo tháng, gộp từ các tuần đã ghi.
 * Tháng nào không có tuần nào thì không xuất hiện.
 */
export interface MonthlyWeight {
  /** 'YYYY-MM' */
  monthKey: string;
  /** Trung bình các tuần trong tháng, làm tròn 1 chữ số. */
  kg: number;
  /** Số tuần có số liệu trong tháng. */
  weeks: number;
  /** Chênh so với tháng trước (âm = giảm). */
  delta: number | null;
}

export function monthlyWeights(weights: Record<string, number>): MonthlyWeight[] {
  const buckets = new Map<string, number[]>();
  for (const [weekKey, kg] of Object.entries(weights)) {
    if (!Number.isFinite(kg) || kg <= 0) continue;
    const mk = weekKey.slice(0, 7);
    const list = buckets.get(mk);
    if (list) list.push(kg);
    else buckets.set(mk, [kg]);
  }

  const keys = [...buckets.keys()].sort((a, b) => a.localeCompare(b));
  return keys.map((monthKey, i) => {
    const list = buckets.get(monthKey) ?? [];
    const kg = Math.round((list.reduce((s, v) => s + v, 0) / list.length) * 10) / 10;
    const prev = i === 0 ? [] : buckets.get(keys[i - 1]) ?? [];
    const prevAvg =
      prev.length > 0 ? prev.reduce((s, v) => s + v, 0) / prev.length : null;
    return {
      monthKey,
      kg,
      weeks: list.length,
      delta: prevAvg == null ? null : Math.round((kg - prevAvg) * 10) / 10,
    };
  });
}

/** Trung bình cân nặng `n` tuần gần nhất. */
export function averageWeight(weights: Record<string, number>, n = 4): number | null {
  const list = weeklyWeights(weights).slice(-n);
  if (list.length === 0) return null;
  const sum = list.reduce((s, w) => s + w.kg, 0);
  return Math.round((sum / list.length) * 10) / 10;
}
