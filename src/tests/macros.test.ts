import { describe, expect, it } from 'vitest';
import {
  MACRO_ROWS,
  gramsFromKcal,
  gramsPer100Kcal,
  kcalFromGrams,
  splitKcal,
} from '../core/macros';

describe('đối chất dinh dưỡng', () => {
  it('đúng hệ số Atwater: đạm 4, tinh bột 4, béo 9', () => {
    const byKey = Object.fromEntries(MACRO_ROWS.map((r) => [r.key, r.kcalPerG]));
    expect(byKey.prot).toBe(4);
    expect(byKey.carb).toBe(4);
    expect(byKey.fat).toBe(9);
    expect(byKey.sugar).toBe(4);
    expect(byKey.fiber).toBe(2);
    expect(byKey.alcohol).toBe(7);
  });

  it('béo nặng calo nhất', () => {
    const fat = MACRO_ROWS.find((r) => r.key === 'fat')!;
    for (const r of MACRO_ROWS) {
      if (r.key === 'fat') continue;
      expect(fat.kcalPerG).toBeGreaterThan(r.kcalPerG);
    }
  });

  it('quy đổi ngược ra số gam để có 100 kcal', () => {
    expect(gramsPer100Kcal(4)).toBe(25);
    expect(gramsPer100Kcal(9)).toBe(11.1);
    expect(gramsPer100Kcal(0)).toBe(0);
  });

  it('tính calo từ số gam', () => {
    expect(kcalFromGrams(100, 4)).toBe(400);
    expect(kcalFromGrams(100, 9)).toBe(900);
    expect(kcalFromGrams(0, 4)).toBe(0);
    expect(kcalFromGrams(-5, 4)).toBe(0);
    expect(kcalFromGrams(Number.NaN, 4)).toBe(0);
  });

  it('tính ngược gam từ calo', () => {
    expect(gramsFromKcal(400, 4)).toBe(100);
    expect(gramsFromKcal(900, 9)).toBe(100);
    expect(gramsFromKcal(0, 4)).toBe(0);
    expect(gramsFromKcal(100, 0)).toBe(0);
  });

  it('chia calo mục tiêu thành 3 chất', () => {
    // 2000 kcal: 30% đạm = 600/4 = 150 g, 40% tinh bột = 800/4 = 200 g,
    // 30% béo = 600/9 = 66.7 g
    const out = splitKcal(2000, { prot: 30, carb: 40, fat: 30 });
    expect(out.prot).toBe(150);
    expect(out.carb).toBe(200);
    expect(out.fat).toBe(66.7);
  });

  it('tổng calo chia ra xấp xỉ mục tiêu', () => {
    const target = 2226;
    const out = splitKcal(target, { prot: 30, carb: 40, fat: 30 });
    const back = out.prot * 4 + out.carb * 4 + out.fat * 9;
    // sai số do làm tròn gam, cho phép lệch dưới 10 kcal
    expect(Math.abs(back - target)).toBeLessThan(10);
  });
});
