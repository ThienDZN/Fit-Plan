import type { ActivityLevel, BodyCheck } from './types';

/**
 * "Tình trạng cơ thể" cập nhật được BẤT CỨ LÚC NÀO (bản 5: bỏ giới hạn 3 ngày cuối tháng).
 * Mỗi lần đo lưu theo NGÀY ĐO (khoá 'YYYY-MM-DD', lấy từ phiếu nếu có); các bản ghi cũ theo tháng
 * ('YYYY-MM') vẫn đọc được. Biểu đồ thống kê xếp theo ngày đo thật.
 */

/** Khóa 'YYYY-MM' của một ngày. */
export function monthKeyOf(dateKey: string): string {
  return dateKey.slice(0, 7);
}

/** Bản ghi MỚI NHẤT trong tháng chứa `dateKey` (null nếu chưa ghi). Hiểu cả khoá tháng lẫn khoá ngày. */
export function checkedInMonth<T>(checks: Record<string, T>, dateKey: string): T | null {
  const month = monthKeyOf(dateKey);
  let best: string | null = null;
  for (const k of Object.keys(checks)) {
    if (k.startsWith(month) && checks[k] != null && (best == null || k > best)) best = k;
  }
  return best == null ? null : checks[best];
}

/** Bản ghi mới nhất toàn bộ lịch sử (theo ngày đo), kèm khoá. */
export function latestCheck<T>(checks: Record<string, T>): { key: string; check: T } | null {
  let best: string | null = null;
  for (const k of Object.keys(checks)) {
    if (checks[k] != null && (best == null || k > best)) best = k;
  }
  return best == null ? null : { key: best, check: checks[best] };
}

/** Ngày hiển thị của một bản ghi: ngày đo nếu có, khoá ngày, không thì giữa tháng. */
export function checkDay(key: string, check: { date?: string }): string {
  if (check.date) return check.date;
  return key.length >= 10 ? key.slice(0, 10) : `${key}-15`;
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
