import { parseDateKey } from './dates';
import type { ActivityLevel, BodyCheck } from './types';

/**
 * "Tình trạng cơ thể" chỉ cập nhật được vào 3 ngày cuối mỗi tháng.
 * Tháng 10 có 31 ngày → 29, 30, 31. Tháng 2 có 28 ngày → 26, 27, 28.
 */
export const CHECK_WINDOW = 3;

/** Số ngày của tháng (monthIndex 0-based). */
export function daysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

/** Ngày đầu tiên được phép cập nhật trong tháng. */
export function windowStartDay(year: number, monthIndex: number): number {
  return Math.max(1, daysInMonth(year, monthIndex) - CHECK_WINDOW + 1);
}

/** Khóa 'YYYY-MM' của một ngày. */
export function monthKeyOf(dateKey: string): string {
  return dateKey.slice(0, 7);
}

/** Ngày `dateKey` có nằm trong 3 ngày cuối tháng không. */
export function inCheckWindow(dateKey: string): boolean {
  const d = parseDateKey(dateKey);
  return d.getDate() >= windowStartDay(d.getFullYear(), d.getMonth());
}

/** Còn mấy ngày nữa tới cửa sổ cập nhật của tháng chứa `dateKey`. */
export function daysUntilWindow(dateKey: string): number {
  const d = parseDateKey(dateKey);
  const start = windowStartDay(d.getFullYear(), d.getMonth());
  return Math.max(0, start - d.getDate());
}

/** Nhãn khoảng ngày cập nhật, ví dụ "29, 30, 31". */
export function windowLabel(year: number, monthIndex: number): string {
  const last = daysInMonth(year, monthIndex);
  const first = windowStartDay(year, monthIndex);
  return Array.from({ length: last - first + 1 }, (_, i) => first + i).join(', ');
}

/** Bản ghi tình trạng cơ thể của tháng chứa `dateKey` (null nếu chưa ghi). */
export function checkedInMonth<T>(checks: Record<string, T>, dateKey: string): T | null {
  return checks[monthKeyOf(dateKey)] ?? null;
}

export type BodyFieldKey = 'kg' | 'smm' | 'fatPct' | 'bmi' | 'bmr';

export interface BodyField {
  key: BodyFieldKey;
  /** Nhóm hiển thị trên form, theo các mục của giấy InBody. */
  group: 'composition' | 'obesity' | 'research';
  unit: string;
  step: string;
  /** Bắt buộc nhập (chỉ cân nặng). */
  required?: boolean;
}

/** Các ô lấy từ giấy InBody, xếp theo đúng thứ tự trên giấy. */
export const BODY_FIELDS: BodyField[] = [
  { key: 'kg', group: 'composition', unit: 'kg', step: '0.1', required: true },
  { key: 'smm', group: 'composition', unit: 'kg', step: '0.1' },
  { key: 'fatPct', group: 'composition', unit: '%', step: '0.1' },
  { key: 'bmi', group: 'obesity', unit: 'kg/m²', step: '0.1' },
  { key: 'bmr', group: 'research', unit: 'kcal', step: '1' },
];

/** Hệ số vận động để tính calo khuyến nghị từ BMR. */
export const ACTIVITY_FACTORS: { key: ActivityLevel; factor: number }[] = [
  { key: 'sedentary', factor: 1.2 },
  { key: 'light', factor: 1.375 },
  { key: 'moderate', factor: 1.55 },
  { key: 'active', factor: 1.725 },
  { key: 'veryActive', factor: 1.9 },
];

export function activityFactor(level: ActivityLevel): number {
  return ACTIVITY_FACTORS.find((a) => a.key === level)?.factor ?? 1.2;
}

/**
 * Calo khuyến nghị (TDEE) = BMR × hệ số vận động.
 * Trả 0 khi chưa có BMR để nơi gọi biết mà dùng số nền cũ.
 */
export function recommendedKcal(check: BodyCheck | null | undefined): number {
  if (!check || check.bmr <= 0) return 0;
  return Math.round(check.bmr * activityFactor(check.activity));
}

/** Khối cơ xương (SMM) so với cân nặng — tỉ lệ % để theo dõi tăng/giảm cơ. */
export function smmPct(check: BodyCheck): number {
  if (check.kg <= 0 || check.smm <= 0) return 0;
  return Math.round((check.smm / check.kg) * 1000) / 10;
}
