import { checkDay, recommendedKcal, smmPct } from './bodyCheck';
import type { ActivityLevel, BodyCheck, Settings, Store } from './types';

/**
 * Mục tiêu nhiệm vụ ngày TÍNH THEO CHỈ SỐ CƠ THỂ (thay cho số cố định 40 g đường, 150 g protein, 6000 bước).
 *
 * Dữ liệu vào: lần đo cơ thể gần nhất tính tới ngày đó (cân nặng, % mỡ, BMI, khối cơ SMM, BMR, mức vận
 * động) + giới tính, chiều cao trong Cài đặt. Calo tiêu hao nền vẫn lấy từ BMR × hệ số vận động
 * (recommendedKcal), nên cả ba nhiệm vụ ăn uống và vận động đều bám theo chỉ số đo.
 *
 *  - Đường tự do: khuyến nghị WHO ≤ 10% năng lượng; người đang thừa mỡ siết còn 7%. 4 kcal/g.
 *  - Protein tối thiểu: 1,6 g/kg; thừa mỡ 1,8 g/kg (giữ cơ khi giảm mỡ); khối cơ thấp +0,2.
 *    Béo phì (BMI ≥ 30) tính theo cân nặng ở BMI 27 để không đòi số quá lớn.
 *  - Bước chân: theo mức vận động (5.000 → 10.000), thừa mỡ +1.000, BMI ≥ 35 tối đa 7.000 để an toàn cho khớp.
 *
 * Chỉ áp dụng cho các ngày từ TARGETS_FROM trở đi để KHÔNG đổi điểm/tinh thạch của những ngày đã qua.
 * Người dùng tắt "tự tính" trong Cài đặt thì dùng đúng số tự nhập như cũ.
 */

/** Ngày bắt đầu áp dụng mục tiêu theo chỉ số (các ngày trước giữ luật cũ). */
export const TARGETS_FROM = '2026-12-03';

export interface PersonalTargets {
  sugarMax: number;
  protMin: number;
  stepGoal: number;
  /** Căn cứ để hiển thị cho người dùng hiểu số này từ đâu ra. */
  basis: {
    /** Ngày của lần đo được dùng. */
    date: string;
    kg: number;
    kcal: number;
    fatPct: number;
    bmi: number;
    overfat: boolean;
  };
}

const round = (v: number, step: number) => Math.round(v / step) * step;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const STEPS_BY_ACTIVITY: Record<ActivityLevel, number> = {
  sedentary: 5000,
  light: 6000,
  moderate: 7500,
  active: 9000,
  veryActive: 10000,
};

/** Tính mục tiêu từ một lần đo. `date` chỉ để ghi lại căn cứ. */
export function personalTargets(check: BodyCheck, settings: Settings, date: string): PersonalTargets {
  const female = settings.gender === 'female';
  const heightM = settings.heightCm && settings.heightCm > 0 ? settings.heightCm / 100 : 0;
  const kg = check.kg > 0 ? check.kg : settings.goal;
  const bmi = check.bmi > 0 ? check.bmi : heightM > 0 ? kg / (heightM * heightM) : 0;
  const kcal = recommendedKcal(check) || settings.base;

  // Thừa mỡ: ưu tiên % mỡ đo được; không có thì dùng BMI.
  const overfat = check.fatPct > 0 ? check.fatPct >= (female ? 32 : 25) : bmi >= 25;

  const sugarMax = clamp(round((kcal * (overfat ? 0.07 : 0.1)) / 4, 5), 20, 50);

  const refKg = bmi >= 30 && heightM > 0 ? Math.min(kg, 27 * heightM * heightM) : kg;
  let perKg = overfat ? 1.8 : 1.6;
  if (check.smm > 0 && smmPct(check) < (female ? 30 : 38)) perKg += 0.2;
  const protMin = clamp(round(refKg * perKg, 5), 60, 220);

  let steps = STEPS_BY_ACTIVITY[check.activity ?? settings.activity ?? 'light'] + (overfat ? 1000 : 0);
  if (bmi >= 35) steps = Math.min(steps, 7000);
  const stepGoal = clamp(round(steps, 500), 4000, 12000);

  return { sugarMax, protMin, stepGoal, basis: { date, kg, kcal: Math.round(kcal), fatPct: check.fatPct, bmi: Math.round(bmi * 10) / 10, overfat } };
}

/** Lần đo gần nhất TÍNH TỚI ngày `dateKey` (null nếu chưa có lần đo nào trước đó). */
export function checkOnOrBefore(
  checks: Record<string, BodyCheck>,
  dateKey: string,
): { day: string; check: BodyCheck } | null {
  let best: { day: string; check: BodyCheck } | null = null;
  for (const [k, c] of Object.entries(checks)) {
    if (!c || !(c.kg > 0)) continue;
    const day = checkDay(k, c);
    if (day <= dateKey && (best == null || day > best.day)) best = { day, check: c };
  }
  return best;
}

/** Mục tiêu cá nhân hoá của ngày `dateKey`; null nếu tắt tự tính, ngày cũ, hoặc chưa có lần đo. */
export function personalTargetsFor(store: Store, dateKey: string): PersonalTargets | null {
  if (store.settings.autoTargets === false || dateKey < TARGETS_FROM) return null;
  const at = checkOnOrBefore(store.bodyChecks, dateKey);
  return at ? personalTargets(at.check, store.settings, at.day) : null;
}

/** Cài đặt dùng để chấm nhiệm vụ ngày: ghi đè đường/protein/bước chân bằng mục tiêu cá nhân hoá. */
export function settingsFor(store: Store, dateKey: string): Settings {
  const t = personalTargetsFor(store, dateKey);
  return t ? { ...store.settings, sug: t.sugarMax, protMin: t.protMin, stepGoal: t.stepGoal } : store.settings;
}
