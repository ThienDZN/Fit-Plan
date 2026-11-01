import { describe, expect, it } from 'vitest';
import {
  ACTIVITY_FACTORS,
  activityFactor,
  checkedInMonth,
  daysInMonth,
  daysUntilWindow,
  inCheckWindow,
  monthKeyOf,
  recommendedKcal,
  smmPct,
  windowLabel,
  windowStartDay,
} from '../core/bodyCheck';
import type { BodyCheck } from '../core/types';

const base: BodyCheck = {
  kg: 75,
  smm: 0,
  fatPct: 0,
  bmi: 0,
  bmr: 0,
  activity: 'sedentary',
  note: '',
  ts: 0,
};

describe('cửa sổ cập nhật tình trạng cơ thể', () => {
  it('tháng 31 ngày thì cửa sổ là 29, 30, 31', () => {
    expect(daysInMonth(2026, 9)).toBe(31);
    expect(windowStartDay(2026, 9)).toBe(29);
    expect(windowLabel(2026, 9)).toBe('29, 30, 31');
  });

  it('tháng 2 có 28 ngày thì cửa sổ là 26, 27, 28', () => {
    expect(daysInMonth(2026, 1)).toBe(28);
    expect(windowStartDay(2026, 1)).toBe(26);
    expect(windowLabel(2026, 1)).toBe('26, 27, 28');
  });

  it('tháng 2 nhuận 29 ngày thì cửa sổ là 27, 28, 29', () => {
    expect(daysInMonth(2024, 1)).toBe(29);
    expect(windowLabel(2024, 1)).toBe('27, 28, 29');
  });

  it('chỉ 3 ngày cuối tháng mới nằm trong cửa sổ', () => {
    expect(inCheckWindow('2026-10-28')).toBe(false);
    expect(inCheckWindow('2026-10-29')).toBe(true);
    expect(inCheckWindow('2026-10-30')).toBe(true);
    expect(inCheckWindow('2026-10-31')).toBe(true);
    expect(inCheckWindow('2026-11-01')).toBe(false);
  });

  it('đếm đúng số ngày còn lại tới cửa sổ', () => {
    expect(daysUntilWindow('2026-10-26')).toBe(3);
    expect(daysUntilWindow('2026-10-28')).toBe(1);
    expect(daysUntilWindow('2026-10-29')).toBe(0);
    expect(daysUntilWindow('2026-10-31')).toBe(0);
  });

  it('khoá tháng đúng định dạng YYYY-MM', () => {
    expect(monthKeyOf('2026-10-31')).toBe('2026-10');
    expect(monthKeyOf('2026-01-05')).toBe('2026-01');
  });

  it('lấy được bản ghi của tháng, tháng chưa ghi thì null', () => {
    const checks = { '2026-10': { ...base, kg: 78, bmi: 24 } };
    expect(checkedInMonth(checks, '2026-10-29')?.kg).toBe(78);
    expect(checkedInMonth(checks, '2026-10-31')?.bmi).toBe(24);
    expect(checkedInMonth(checks, '2026-11-01')).toBeNull();
  });
});

describe('calo khuyến nghị từ BMR', () => {
  it('hệ số vận động tăng dần', () => {
    const factors = ACTIVITY_FACTORS.map((a) => a.factor);
    expect(factors).toEqual([...factors].sort((x, y) => x - y));
    expect(activityFactor('sedentary')).toBe(1.2);
    expect(activityFactor('veryActive')).toBe(1.9);
  });

  it('chưa có BMR thì trả 0 để nơi gọi dùng số nền cũ', () => {
    expect(recommendedKcal(null)).toBe(0);
    expect(recommendedKcal({ ...base, bmr: 0 })).toBe(0);
  });

  it('tính BMR × hệ số vận động', () => {
    // 1436 kcal × 1.55 ≈ 2226
    expect(recommendedKcal({ ...base, bmr: 1436, activity: 'moderate' })).toBe(2226);
    // 1436 × 1.2 = 1723.2 -> 1723
    expect(recommendedKcal({ ...base, bmr: 1436, activity: 'sedentary' })).toBe(1723);
  });

  it('mức vận động cao hơn thì calo khuyến nghị cao hơn', () => {
    const bmr = 1500;
    const low = recommendedKcal({ ...base, bmr, activity: 'sedentary' });
    const high = recommendedKcal({ ...base, bmr, activity: 'active' });
    expect(high).toBeGreaterThan(low);
  });
});

describe('chỉ số suy ra từ giấy InBody', () => {
  it('tính % khối cơ xương trên cân nặng', () => {
    expect(smmPct({ ...base, kg: 80, smm: 36 })).toBe(45);
    expect(smmPct({ ...base, kg: 0, smm: 0 })).toBe(0);
  });
});
