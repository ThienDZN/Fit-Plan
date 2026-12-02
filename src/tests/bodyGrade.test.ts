import { describe, expect, it } from 'vitest';
import { fatLevel, gradeParts, muscleLevel, segFatLevel, segLeanLevel, severity } from '../core/bodyGrade';
import type { BodyCheck } from '../core/types';

const c = (p: Partial<BodyCheck> = {}): BodyCheck => ({ kg: 70, smm: 30, fatPct: 18, bmi: 22, bmr: 1650, activity: 'light', note: '', ts: 1, ...p });

describe('mức mỡ và cơ toàn thân', () => {
  it('nam: ≤20 ổn, ≤25 chú ý, ≤30 nên cải thiện, >30 giảm mỡ gấp', () => {
    expect(fatLevel(c({ fatPct: 20 }))).toBe('good');
    expect(fatLevel(c({ fatPct: 24 }))).toBe('watch');
    expect(fatLevel(c({ fatPct: 29 }))).toBe('warn');
    expect(fatLevel(c({ fatPct: 33 }))).toBe('urgent');
  });

  it('nữ có ngưỡng cao hơn nam 8 điểm', () => {
    expect(fatLevel(c({ fatPct: 27 }), 'female')).toBe('good');
    expect(fatLevel(c({ fatPct: 27 }), 'male')).toBe('warn');
  });

  it('không có % mỡ thì dùng BMI', () => {
    expect(fatLevel(c({ fatPct: 0, bmi: 31 }))).toBe('urgent');
    expect(fatLevel(c({ fatPct: 0, bmi: 22 }))).toBe('good');
    expect(fatLevel(c({ fatPct: 0, bmi: 0 }))).toBe('good');
  });

  it('khối cơ: thiếu thì tay chân cần tập', () => {
    expect(muscleLevel(c({ smm: 30 }))).toBe('good'); // 42,9%
    expect(muscleLevel(c({ smm: 26 }))).toBe('watch'); // 37,1%
    expect(muscleLevel(c({ smm: 22 }))).toBe('warn'); // 31,4%
    expect(muscleLevel(c({ smm: 0 }))).toBe('good');
  });

  it('chỉ số riêng từng phần theo phiếu', () => {
    expect(segFatLevel(105)).toBe('good');
    expect(segFatLevel(125)).toBe('watch');
    expect(segFatLevel(150)).toBe('warn');
    expect(segFatLevel(170)).toBe('urgent');
    expect(segLeanLevel(100)).toBe('good');
    expect(segLeanLevel(90)).toBe('watch');
    expect(segLeanLevel(80)).toBe('warn');
  });
});

describe('gradeParts: tô màu từng phần', () => {
  it('khoẻ mạnh: mọi phần đều ổn', () => {
    const g = gradeParts(c());
    for (const p of Object.values(g)) expect(p.level).toBe('good');
  });

  it('thừa mỡ nặng: thân đỏ (giảm mỡ gấp), tay chân nhẹ hơn một bậc', () => {
    const g = gradeParts(c({ fatPct: 34, bmi: 31 }));
    expect(g.torso).toEqual({ level: 'urgent', reason: 'fat' });
    expect(g.armL.level).toBe('warn');
    expect(g.legR.level).toBe('warn');
    expect(severity(g.torso.level)).toBeGreaterThan(severity(g.armL.level));
  });

  it('mỡ vừa phải: thân vàng, tay chân vẫn xanh', () => {
    const g = gradeParts(c({ fatPct: 24 }));
    expect(g.torso.level).toBe('watch');
    expect(g.armR.level).toBe('good');
  });

  it('thiếu cơ: tay và chân cam vì thiếu cơ, thân không bị ảnh hưởng', () => {
    const g = gradeParts(c({ smm: 22 }));
    expect(g.legL).toEqual({ level: 'warn', reason: 'muscle' });
    expect(g.armR.level).toBe('warn');
    expect(g.torso.level).toBe('good');
  });

  it('có số riêng từng phần theo phiếu thì chấm đúng từng phần, tay trái khác tay phải', () => {
    const g = gradeParts(
      c({ seg: { trunk: { fat: 170 }, armL: { fat: 135 }, armR: { fat: 100, lean: 99 }, legL: { lean: 80 }, legR: { fat: 100, lean: 100 } } }),
    );
    expect(g.torso.level).toBe('urgent');
    expect(g.armL.level).toBe('warn');
    expect(g.armR.level).toBe('good');
    expect(g.legL).toEqual({ level: 'warn', reason: 'muscle' });
    expect(g.legR.level).toBe('good');
  });

  it('vừa mỡ cao vừa thiếu cơ thì ghi cả hai lý do', () => {
    const g = gradeParts(c({ fatPct: 33, smm: 22 }));
    expect(g.legL.reason).toBe('both');
  });
});
