import { describe, expect, it } from 'vitest';
import { ACTIVITIES, DEFAULTS } from '../config';
import { burn, stepGoalOf, stepsKcal } from '../core/formulas';
import { evaluate } from '../core/report';
import { taskImpact } from '../core/summary';
import type { Day, Settings, Store } from '../core/types';
import { createDay } from '../storage/seed';
import { emptyStore } from '../storage/storage';

const settings: Settings = {
  base: DEFAULTS.base,
  def: DEFAULTS.def,
  goal: DEFAULTS.goal,
  sug: DEFAULTS.sug,
  protMin: DEFAULTS.protMin,
  alarm: DEFAULTS.alarm,
};

const restDay = (partial: Partial<Day> = {}): Day => ({
  work: true,
  eat: 1700,
  sugar: 0,
  oil: 'none',
  prot: 160,
  res: 'ok',
  reason: 'nghỉ',
  ss: [{ a: 0, min: 60, lv: 1 }],
  ...partial,
});

describe('bước chân trong Nhiệm vụ hệ thống', () => {
  it('"Đi bộ 6000 bước" không còn trong danh sách chọn bài tập', () => {
    expect(ACTIVITIES.find((a) => a.id === 12)?.hidden).toBe(true);
  });

  it('ngày mới có ô bước chân, mục tiêu mặc định 6000', () => {
    expect(createDay('2026-11-10').steps).toBe(0);
    expect(stepGoalOf(settings)).toBe(6000);
    expect(stepGoalOf({ ...settings, stepGoal: 8000 })).toBe(8000);
  });

  it('bước chân cộng vào calo đốt, kể cả ngày nghỉ', () => {
    expect(stepsKcal(6000, 78)).toBe(211);
    expect(burn(restDay({ steps: 6000 }), 78)).toBe(211);
    expect(burn(restDay(), 78)).toBe(0);
  });

  it('chưa đủ bước thì nhiệm vụ chưa đạt; đủ thì đạt', () => {
    const miss = evaluate(restDay({ steps: 4500 }), 78, settings);
    expect(miss.ok).toBe(false);
    expect(miss.reasons.some((r) => r.includes('1.500 bước'))).toBe(true);
    expect(evaluate(restDay({ steps: 6000 }), 78, settings).reasons.some((r) => r.includes('bước'))).toBe(
      false,
    );
  });

  it('ngày cũ chưa có ô bước chân thì không bị chấm mục này', () => {
    expect(evaluate(restDay(), 78, settings).reasons.some((r) => r.includes('bước'))).toBe(false);
  });
});

describe('Nhiệm vụ → cân nặng', () => {
  it('cộng thâm hụt thực tế, quy ra kg và so với cân thật', () => {
    const store: Store = {
      ...emptyStore(),
      settings: { ...emptyStore().settings, base: 2200 },
      weights: { '2026-11-02': 78, '2026-11-09': 77.6 },
      days: {
        // cân 77.6 kg: tiêu hao 2200 + 210 (6000 bước), ăn 1650 -> thâm hụt 760
        '2026-11-09': restDay({ eat: 1650, steps: 6000 }),
        // tiêu hao 2200 + 105 (3000 bước), ăn 2500 -> dư 195, chưa đạt
        '2026-11-10': restDay({ eat: 2500, res: 'fail', steps: 3000 }),
      },
    };
    const r = taskImpact(store, '2026-11-10', 7);
    expect(r.logged).toBe(2);
    expect(r.passed).toBe(1);
    expect(r.deficit).toBe(760 - 195);
    expect(r.expectedKg).toBe(-0.07);
    expect(r.actualKg).toBe(-0.4);
    expect(r.avgSteps).toBe(4500);
    expect(r.stepDays).toBe(1);
  });
});
