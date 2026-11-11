import { describe, expect, it } from 'vitest';
import { ALL_FOODS, FOOD_GROUPS, macrosFor, normalize, searchFoods } from '../data/foods';

describe('bảng thành phần thực phẩm', () => {
  it('có đủ 9 nhóm, mỗi nhóm đều có món và tổng hơn 200 món', () => {
    expect(FOOD_GROUPS).toHaveLength(9);
    expect(ALL_FOODS.length).toBeGreaterThan(200);
    for (const g of FOOD_GROUPS) {
      expect(g.foods.length).toBeGreaterThan(0);
    }
  });

  it('có đủ các món chính', () => {
    const names = ALL_FOODS.map((f) => f.name).join(' | ');
    for (const must of [
      'Ức gà',
      'Thịt bò',
      'Thịt heo',
      'Cá hồi',
      'Tôm',
      'Trứng gà',
      'Sữa tươi',
      'Khoai lang',
      'Cơm trắng',
      'Chuối',
      'Táo',
      'Ổi',
      'Mận',
      'Nho',
      'Dưa hấu',
      'Xoài',
      'Phở bò',
      'Bánh mì thịt',
      'Bắp cải',
    ]) {
      expect(names).toContain(must);
    }
  });

  it('không có món trùng tên', () => {
    const names = ALL_FOODS.map((f) => f.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('mọi món đều có số liệu hợp lệ', () => {
    for (const f of ALL_FOODS) {
      expect(f.kcal, f.name).toBeGreaterThan(0);
      expect(f.prot, f.name).toBeGreaterThanOrEqual(0);
      expect(f.fat, f.name).toBeGreaterThanOrEqual(0);
      expect(f.carb, f.name).toBeGreaterThanOrEqual(0);
    }
  });

  it('kcal khớp với 4*đạm + 9*béo + 4*tinh bột (trừ món có cồn)', () => {
    for (const f of ALL_FOODS) {
      // bia/rượu có cồn nên kcal không suy ra được từ 3 chất
      if (f.name.includes('cồn')) continue;
      const calc = f.prot * 4 + f.fat * 9 + f.carb * 4;
      expect(Math.abs(calc - f.kcal), `${f.name}: ${calc} vs ${f.kcal}`).toBeLessThan(20);
    }
  });

  it('bỏ dấu để tìm không cần gõ dấu', () => {
    expect(normalize('Ức gà')).toBe('uc ga');
    expect(normalize('Đu đủ')).toBe('du du');
  });

  it('tìm được theo tên không dấu', () => {
    expect(searchFoods('uc ga').map((f) => f.name)).toContain('Ức gà (bỏ da)');
    expect(searchFoods('thit bo').length).toBeGreaterThan(0);
    expect(searchFoods('chuoi').map((f) => f.name)).toContain('Chuối');
    expect(searchFoods('')).toHaveLength(ALL_FOODS.length);
    expect(searchFoods('zzzz')).toHaveLength(0);
  });

  it('tính thành phần theo số gam', () => {
    const chicken = ALL_FOODS.find((f) => f.name === 'Ức gà (bỏ da)')!;
    const m = macrosFor(chicken, 100);
    expect(m.kcal).toBe(165);
    expect(m.prot).toBe(31);
    // 200 g thì gấp đôi
    const dbl = macrosFor(chicken, 200);
    expect(dbl.kcal).toBe(330);
    expect(dbl.prot).toBe(62);
    // 50 g thì bằng nửa
    const half = macrosFor(chicken, 50);
    expect(half.kcal).toBe(83);
    expect(half.prot).toBe(15.5);
  });

  it('số gam không hợp lệ thì trả 0', () => {
    const banana = ALL_FOODS.find((f) => f.name === 'Chuối')!;
    expect(macrosFor(banana, 0)).toEqual({ kcal: 0, prot: 0, fat: 0, carb: 0 });
    expect(macrosFor(banana, -10)).toEqual({ kcal: 0, prot: 0, fat: 0, carb: 0 });
    expect(macrosFor(banana, Number.NaN)).toEqual({ kcal: 0, prot: 0, fat: 0, carb: 0 });
  });

  it('quy đổi theo đơn vị: 1 quả chuối 118 g', () => {
    const banana = ALL_FOODS.find((f) => f.name === 'Chuối')!;
    expect(banana.unitG).toBe(118);
    expect(macrosFor(banana, 118).kcal).toBe(105);
  });
});
