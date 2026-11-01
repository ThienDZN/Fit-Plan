import { describe, expect, it } from 'vitest';
import {
  averageWeight,
  bmrOf,
  energyPlan,
  forecastGoal,
  tdeeOf,
  weeklyWeights,
} from '../core/energy';
import type { Settings } from '../core/types';

const base: Settings = {
  base: 2130,
  def: 450,
  goal: 70,
  sug: 40,
  protMin: 150,
  alarm: '22:20',
};

describe('BMR & TDEE', () => {
  it('BMR nam theo Mifflin-St Jeor', () => {
    // 10*78 + 6.25*175 - 5*30 + 5 = 780 + 1093.75 - 150 + 5 = 1728.75 → 1729
    expect(bmrOf(78, 175, 30, 'male')).toBe(1729);
  });

  it('BMR nữ thấp hơn nam cùng thông số', () => {
    const m = bmrOf(78, 175, 30, 'male');
    const f = bmrOf(78, 175, 30, 'female');
    expect(f).toBe(m - 166); // khác 5 vs -161
    expect(f).toBeLessThan(m);
  });

  it('thiếu dữ liệu thì BMR = 0', () => {
    expect(bmrOf(0, 175, 30, 'male')).toBe(0);
    expect(bmrOf(78, 0, 30, 'male')).toBe(0);
    expect(bmrOf(78, 175, 0, 'male')).toBe(0);
  });

  it('TDEE = BMR × hệ số vận động', () => {
    const bmr = bmrOf(78, 175, 30, 'male');
    expect(tdeeOf({ kg: 78, heightCm: 175, age: 30, gender: 'male', activity: 'sedentary' })).toBe(
      Math.round(bmr * 1.2),
    );
    expect(tdeeOf({ kg: 78, heightCm: 175, age: 30, gender: 'male', activity: 'moderate' })).toBe(
      Math.round(bmr * 1.55),
    );
  });
});

describe('kế hoạch năng lượng', () => {
  it('calo mục tiêu = TDEE − thâm hụt', () => {
    const r = energyPlan(
      { kg: 78, heightCm: 175, age: 30, gender: 'male', activity: 'moderate' },
      500,
    );
    expect(r.ok).toBe(true);
    expect(r.target).toBe(r.tdee - 500);
    expect(r.deficit).toBe(500);
  });

  it('tốc độ giảm kg/tuần theo 7700 kcal', () => {
    const r = energyPlan(
      { kg: 78, heightCm: 175, age: 30, gender: 'male', activity: 'moderate' },
      500,
    );
    // 500 * 7 / 7700 = 0.4545...
    expect(r.kgPerWeek).toBeCloseTo(0.4545, 3);
  });

  it('thâm hụt lớn hơn TDEE thì chặn ở sàn 1000 kcal', () => {
    const r = energyPlan(
      { kg: 78, heightCm: 175, age: 30, gender: 'male', activity: 'sedentary' },
      99999,
    );
    expect(r.target).toBe(1000);
    expect(r.deficit).toBe(r.tdee - 1000);
  });

  it('thiếu chiều cao/tuổi thì ok = false', () => {
    const r = energyPlan({ kg: 78, heightCm: 0, age: 0, gender: 'male', activity: 'light' }, 450);
    expect(r.ok).toBe(false);
    expect(r.tdee).toBe(0);
    expect(r.kgPerWeek).toBe(0);
  });

  it('thâm hụt âm bị coi như 0', () => {
    const r = energyPlan(
      { kg: 78, heightCm: 175, age: 30, gender: 'male', activity: 'moderate' },
      -100,
    );
    expect(r.deficit).toBe(0);
    expect(r.target).toBe(r.tdee);
  });
});

describe('dự báo về đích', () => {
  it('78 kg về 70 kg ở 0,45 kg/tuần', () => {
    const f = forecastGoal(78, 70, 0.4545, '2026-10-31');
    expect(f.reached).toBe(false);
    expect(f.toGo).toBe(8);
    // 8 / 0.4545 = 17.6 tuần → 123 ngày
    expect(f.weeks).toBeCloseTo(17.6, 1);
    expect(f.etaKey).toBe('2027-03-03');
  });

  it('đã đạt mục tiêu thì reached = true', () => {
    const f = forecastGoal(70, 70, 0.5, '2026-10-31');
    expect(f.reached).toBe(true);
    expect(f.toGo).toBe(0);
  });

  it('không có tốc độ giảm thì không có ngày', () => {
    const f = forecastGoal(78, 70, 0, '2026-10-31');
    expect(f.reached).toBe(false);
    expect(f.etaKey).toBeNull();
    expect(f.weeks).toBe(Infinity);
  });
});

describe('lịch sử cân theo tuần', () => {
  it('sắp xếp tăng dần và tính chênh lệch', () => {
    const list = weeklyWeights({
      '2026-10-19': 78.5,
      '2026-10-05': 79.4,
      '2026-10-12': 79,
    });
    expect(list.map((w) => w.weekKey)).toEqual(['2026-10-05', '2026-10-12', '2026-10-19']);
    expect(list[0].delta).toBeNull();
    expect(list[1].delta).toBe(-0.4);
    expect(list[2].delta).toBe(-0.5);
  });

  it('bỏ qua giá trị không hợp lệ', () => {
    const list = weeklyWeights({ '2026-10-05': 79, '2026-10-12': Number.NaN });
    expect(list).toHaveLength(1);
  });

  it('trung bình 4 tuần gần nhất', () => {
    const w = {
      '2026-09-28': 80.4,
      '2026-10-05': 80,
      '2026-10-12': 79.5,
      '2026-10-19': 79,
      '2026-10-26': 78.4,
    };
    // lấy 4 tuần cuối: 80, 79.5, 79, 78.4 → 79.225 → 79.2
    expect(averageWeight(w, 4)).toBe(79.2);
    expect(averageWeight({}, 4)).toBeNull();
  });
});

describe('giá trị mặc định khớp thể trạng hiện tại', () => {
  it('mục tiêu 70 kg và protein tối thiểu 150 g', () => {
    expect(base.goal).toBe(70);
    expect(base.protMin).toBe(150);
  });
});
