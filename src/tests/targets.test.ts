import { describe, expect, it } from 'vitest';
import { checkTasks } from '../core/tasks';
import { TARGETS_FROM, checkOnOrBefore, personalTargets, personalTargetsFor, settingsFor } from '../core/targets';
import type { BodyCheck, Day, Store } from '../core/types';
import { emptyStore } from '../storage/storage';

const check = (p: Partial<BodyCheck> = {}): BodyCheck => ({
  kg: 70,
  smm: 30,
  fatPct: 20,
  bmi: 23,
  bmr: 1650,
  activity: 'light',
  note: '',
  ts: 1,
  ...p,
});

const store = (checks: Record<string, BodyCheck>, patch: Partial<Store['settings']> = {}): Store => {
  const s = emptyStore();
  s.bodyChecks = checks;
  s.settings = { ...s.settings, heightCm: 175, gender: 'male', ...patch };
  return s;
};

describe('mục tiêu tính theo chỉ số cơ thể', () => {
  it('người bình thường: đường 10% năng lượng, protein 1,6 g/kg, bước theo mức vận động', () => {
    const t = personalTargets(check(), store({}).settings, '2026-12-02');
    // BMR 1650 × 1,375 (nhẹ) ≈ 2269 kcal → 10% / 4 ≈ 57 → trần 50 g
    expect(t.sugarMax).toBe(50);
    expect(t.protMin).toBe(110); // 70 × 1,6 = 112 → 110
    expect(t.stepGoal).toBe(6000);
    expect(t.basis.overfat).toBe(false);
  });

  it('thừa mỡ: siết đường (7%), tăng protein (1,8 g/kg) và bước chân (+1.000)', () => {
    const t = personalTargets(check({ fatPct: 30, bmi: 27, kg: 80, smm: 34 }), store({}).settings, '2026-12-02');
    expect(t.basis.overfat).toBe(true);
    expect(t.sugarMax).toBeLessThan(50);
    expect(t.protMin).toBe(145); // 80 × 1,8 = 144 → 145
    expect(t.stepGoal).toBe(7000);
  });

  it('khối cơ thấp: protein cộng thêm 0,2 g/kg; béo phì tính theo cân nặng ở BMI 27', () => {
    const lowMuscle = personalTargets(check({ smm: 24 }), store({}).settings, 'd'); // 24/70 = 34% < 38%
    expect(lowMuscle.protMin).toBe(125); // 70 × 1,8 = 126 → 125
    const obese = personalTargets(check({ kg: 120, bmi: 39, fatPct: 40 }), store({}).settings, 'd');
    // 27 × 1,75² = 82,7 kg × 2,0 ≈ 165, không phải 120 × 2,0 = 240
    expect(obese.protMin).toBeLessThan(180);
    expect(obese.stepGoal).toBeLessThanOrEqual(7000);
  });

  it('nữ có ngưỡng % mỡ cao hơn nam', () => {
    const f = store({}, { gender: 'female' }).settings;
    expect(personalTargets(check({ fatPct: 28 }), f, 'd').basis.overfat).toBe(false);
    expect(personalTargets(check({ fatPct: 28 }), store({}).settings, 'd').basis.overfat).toBe(true);
  });

  it('luôn nằm trong giới hạn an toàn', () => {
    const t = personalTargets(check({ kg: 300, bmi: 60, fatPct: 60, bmr: 5000, activity: 'veryActive' }), store({}).settings, 'd');
    expect(t.sugarMax).toBeGreaterThanOrEqual(20);
    expect(t.sugarMax).toBeLessThanOrEqual(50);
    expect(t.protMin).toBeLessThanOrEqual(220);
    expect(t.stepGoal).toBeLessThanOrEqual(12000);
  });
});

describe('áp dụng theo ngày', () => {
  const checks = { '2026-12-02': check(), '2026-12-20': check({ kg: 80, fatPct: 30, bmi: 27, smm: 34 }) };

  it('lần đo gần nhất tính TỚI ngày đó', () => {
    expect(checkOnOrBefore(checks, '2026-12-10')?.day).toBe('2026-12-02');
    expect(checkOnOrBefore(checks, '2026-12-25')?.day).toBe('2026-12-20');
    expect(checkOnOrBefore(checks, '2026-11-30')).toBeNull();
  });

  it('chưa có lần đo hoặc ngày trước TARGETS_FROM thì giữ luật cũ (không đổi tinh thạch quá khứ)', () => {
    const s = store(checks);
    expect(personalTargetsFor(emptyStore(), '2026-12-10')).toBeNull();
    expect(personalTargetsFor(s, '2026-11-30')).toBeNull();
    expect(settingsFor(s, '2026-11-30')).toBe(s.settings);
    expect(TARGETS_FROM <= '2026-12-03').toBe(true);
  });

  it('tắt tự tính thì dùng số tự nhập', () => {
    const s = store(checks, { autoTargets: false, sug: 33, protMin: 99 });
    expect(personalTargetsFor(s, '2026-12-10')).toBeNull();
    expect(settingsFor(s, '2026-12-10').sug).toBe(33);
  });

  it('settingsFor ghi đè đường/protein/bước và các nhiệm vụ chấm theo số đó', () => {
    const s = store(checks);
    const eff = settingsFor(s, '2026-12-10');
    expect(eff.protMin).toBe(110);
    const day: Day = { work: false, eat: 1800, sugar: 49, oil: 'none', prot: 112, res: 'ok', reason: '', steps: 6100, ss: [] };
    const tasks = checkTasks(day, 70, eff);
    expect(tasks.find((t) => t.id === 'prot')?.done).toBe(true); // 112 ≥ 110 (luật cũ 150 thì không đạt)
    expect(tasks.find((t) => t.id === 'sugar')?.done).toBe(true); // 49 ≤ 50 (luật cũ 40 thì không đạt)
    expect(tasks.find((t) => t.id === 'steps')?.done).toBe(true); // 6100 ≥ 6000
    expect(checkTasks(day, 70, s.settings).find((t) => t.id === 'prot')?.done).toBe(false);
  });

  it('lần đo mới hơn thì ngày sau đó dùng mục tiêu mới, ngày trước vẫn giữ mục tiêu cũ', () => {
    const s = store(checks);
    expect(personalTargetsFor(s, '2026-12-10')?.protMin).toBe(110);
    expect(personalTargetsFor(s, '2026-12-25')?.protMin).toBe(145);
  });
});
