import { describe, expect, it } from 'vitest';
import { applyProfile, needsProfile } from '../core/profile';
import { baseKcalFor, kgForDay } from '../core/summary';
import { emptyStore, migrate } from '../storage/storage';

describe('thông tin cá nhân (bản 4.0)', () => {
  it('cài mới không có thông tin cá nhân sẵn và bắt nhập', () => {
    const s = emptyStore();
    expect(s.settings.heightCm).toBeUndefined();
    expect(s.settings.age).toBeUndefined();
    expect(s.settings.gender).toBeUndefined();
    expect(s.bodyChecks).toEqual({});
    expect(s.measurements).toEqual([]);
    expect(s.goal).toEqual({});
    expect(needsProfile(s)).toBe(true);
  });

  it('dữ liệu bản 4.0 mở lại không bị nạp thông tin mẫu', () => {
    const m = migrate(JSON.parse(JSON.stringify(emptyStore())), '2026-11-11');
    expect(m.settings.heightCm).toBeUndefined();
    expect(m.bodyChecks).toEqual({});
    expect(needsProfile(m)).toBe(true);
  });

  it('nâng cấp từ bản cũ giữ nguyên thông tin đang dùng, không bắt nhập lại', () => {
    const old = {
      schemaVersion: 2,
      days: { '2026-11-01': { work: true, eat: 1800, sugar: 0, oil: 'none', prot: 150, res: 'ok', reason: '', ss: [] } },
      settings: { base: 2680, def: 450, goal: 70, sug: 40, protMin: 150, alarm: '22:20', heightCm: 176, age: 31 },
      bodyChecks: {
        '2026-10': { kg: 77, smm: 34, fatPct: 21, bmi: 25, bmr: 1720, activity: 'moderate', note: '', ts: 1 },
      },
      weights: { '2026-10-27': 77.2 },
      toeicWords: [{ id: 'w1', en: 'schedule', vi: 'lịch', addedAt: '2026-11-01', ts: 1 }],
      mascotStage: 3,
    };
    const m = migrate(old, '2026-11-11');
    expect(m.settings.heightCm).toBe(176);
    expect(m.settings.age).toBe(31);
    expect(m.settings.gender).toBe('male');
    expect(m.bodyChecks['2026-10'].kg).toBe(77);
    expect(m.weights).toEqual({ '2026-10-27': 77.2 });
    expect(m.days['2026-11-01'].res).toBe('ok');
    expect(m.toeicWords).toHaveLength(1);
    expect(m.mascotStage).toBe(3);
    expect(needsProfile(m)).toBe(false);
  });

  it('nhập thông tin xong thì có cân nặng và calo nền để tính', () => {
    const s = applyProfile(
      emptyStore(),
      { gender: 'female', age: 25, heightCm: 160, weight: 55, goalWeight: 50, activity: 'light' },
      '2026-11-11',
    );
    expect(needsProfile(s)).toBe(false);
    expect(kgForDay(s, '2026-11-11')).toBe(55);
    // Mifflin-St Jeor nữ: 10·55 + 6.25·160 − 5·25 − 161 = 1264; × 1.375 ≈ 1738.
    expect(s.bodyChecks['2026-11'].bmr).toBe(1264);
    expect(baseKcalFor(s, '2026-11-11')).toBe(1738);
    expect(s.settings.goal).toBe(50);
    expect(s.goal.weight).toBe(50);
  });
});
