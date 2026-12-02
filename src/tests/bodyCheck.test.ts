import { describe, expect, it } from 'vitest';
import {
  ACTIVITY_FACTORS,
  activityFactor,
  checkDay,
  checkedInMonth,
  latestCheck,
  monthKeyOf,
  recommendedKcal,
  smmPct,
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

describe('cập nhật tình trạng cơ thể bất cứ lúc nào, lưu theo ngày đo', () => {
  it('khoá tháng đúng định dạng YYYY-MM', () => {
    expect(monthKeyOf('2026-10-31')).toBe('2026-10');
    expect(monthKeyOf('2026-01-05')).toBe('2026-01');
  });

  it('bản ghi khoá tháng (cũ) vẫn lấy được, tháng chưa ghi thì null', () => {
    const checks = { '2026-10': { ...base, kg: 78, bmi: 24 } };
    expect(checkedInMonth(checks, '2026-10-29')?.kg).toBe(78);
    expect(checkedInMonth(checks, '2026-10-31')?.bmi).toBe(24);
    expect(checkedInMonth(checks, '2026-11-01')).toBeNull();
  });

  it('nhiều lần đo trong tháng: lấy lần đo MỚI NHẤT theo ngày đo', () => {
    const checks = {
      '2026-12-02': { ...base, kg: 71 },
      '2026-12-15': { ...base, kg: 69.5 },
      '2026-12': { ...base, kg: 80 }, // khoá tháng cũ luôn cũ hơn mọi khoá ngày
    };
    expect(checkedInMonth(checks, '2026-12-20')?.kg).toBe(69.5);
    expect(latestCheck(checks)?.key).toBe('2026-12-15');
  });

  it('lần đo cập nhật giữa tháng, không còn giới hạn 3 ngày cuối tháng', () => {
    const checks = { '2026-12-03': { ...base, kg: 72 } };
    expect(checkedInMonth(checks, '2026-12-03')?.kg).toBe(72);
    expect(latestCheck({})).toBeNull();
  });

  it('checkDay: ngày đo nếu có, khoá ngày, không thì giữa tháng', () => {
    expect(checkDay('2026-12-02', { date: '2026-12-02' })).toBe('2026-12-02');
    expect(checkDay('2026-11', {})).toBe('2026-11-15');
    expect(checkDay('2026-12-09', {})).toBe('2026-12-09');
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
