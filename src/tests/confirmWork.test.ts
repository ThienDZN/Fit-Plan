import { describe, expect, it } from 'vitest';
import { burn, plan } from '../core/formulas';
import type { Day } from '../core/types';

const day = (work: boolean, ss: Day['ss'] = [{ a: 1, min: 60, lv: 1 }]): Day => ({
  work,
  eat: 2000,
  sugar: 20,
  oil: 'none',
  prot: 160,
  res: null,
  reason: '',
  ss,
});

describe('cờ day.work', () => {
  it('chưa xác nhận thì calo đốt bằng 0 dù đã chọn buổi tập', () => {
    const d = day(false);
    expect(plan(d, 78)).toBeGreaterThan(0);
    expect(burn(d, 78)).toBe(0);
  });

  it('xác nhận rồi thì calo đốt bằng đúng kế hoạch', () => {
    const d = day(true);
    expect(burn(d, 78)).toBe(plan(d, 78));
    expect(burn(d, 78)).toBeGreaterThan(0);
  });

  it('ngày nghỉ không sinh calo dù đã xác nhận', () => {
    const d = day(true, [{ a: 0, min: 60, lv: 1 }]);
    expect(burn(d, 78)).toBe(0);
  });
});
