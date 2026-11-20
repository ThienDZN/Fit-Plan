import { emptyHienKim } from '../core/hienkim';
import { emptyShop } from '../core/shop';
import { describe, expect, it } from 'vitest';
import { DEFAULTS } from '../config';
import { kgForDay } from '../core/summary';
import type { BodyCheck, Day, Store } from '../core/types';

function check(kg: number): BodyCheck {
  return {
    kg,
    smm: 34.4,
    fatPct: 22.5,
    bmi: 25.5,
    bmr: 1730,
    activity: 'moderate',
    note: '',
    ts: 1,
  };
}

function store(
  weights: Record<string, number> = {},
  bodyChecks: Record<string, BodyCheck> = {},
): Store {
  return {
    schemaVersion: 2,
    days: {} as Record<string, Day>,
    weights,
    settings: { base: 2500, def: 500, goal: 70, sug: 40, protMin: 150, alarm: '22:20' },
    toeicWords: [],
    bodyChecks,
    measurements: [],
    goal: {},
    reading: {},
    mastered: {},
    mascotStage: 0,
    shop: emptyShop(),
    hienKim: emptyHienKim(),
  };
}

describe('kgForDay', () => {
  it('ưu tiên cân nặng InBody của tháng', () => {
    const s = store({ '2026-10-26': 75 }, { '2026-11': check(78.1) });
    expect(kgForDay(s, '2026-11-10')).toBe(78.1);
  });

  it('tháng không có InBody thì lấy cân tuần gần nhất', () => {
    const s = store({ '2026-10-26': 75 }, { '2026-11': check(78.1) });
    expect(kgForDay(s, '2026-12-04')).toBe(75);
  });

  it('không có InBody lẫn cân tuần thì dùng mặc định', () => {
    expect(kgForDay(store(), '2026-11-10')).toBe(DEFAULTS.pw);
  });

  it('bỏ qua bản ghi InBody có cân nặng 0', () => {
    const s = store({ '2026-10-26': 75 }, { '2026-11': check(0) });
    expect(kgForDay(s, '2026-11-10')).toBe(75);
  });

  it('cân tuần của tương lai không được dùng cho ngày trong quá khứ', () => {
    const s = store({ '2026-12-07': 70 });
    expect(kgForDay(s, '2026-11-10')).toBe(DEFAULTS.pw);
  });
});
