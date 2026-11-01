import { describe, expect, it } from 'vitest';
import { bodyShapeOf, partPath, shapePath } from '../core/bodyShape';
import type { BodyCheck } from '../core/types';

const check = (patch: Partial<BodyCheck> = {}): BodyCheck => ({
  kg: 78,
  smm: 34,
  fatPct: 21,
  bmi: 25.5,
  bmr: 1750,
  activity: 'moderate',
  note: '',
  ts: 1,
  ...patch,
});

describe('bodyShapeOf', () => {
  it('trả về rỗng khi chưa có bản ghi', () => {
    const s = bodyShapeOf(null);
    expect(s.ok).toBe(false);
    expect(s.parts).toHaveLength(0);
  });

  it('trả về rỗng khi cân nặng bằng 0', () => {
    expect(bodyShapeOf(check({ kg: 0 })).ok).toBe(false);
  });

  it('dựng đủ 5 mảnh: thân, hai tay, hai chân', () => {
    const s = bodyShapeOf(check());
    expect(s.ok).toBe(true);
    expect(s.parts.map((p) => p.name).sort()).toEqual(['armL', 'armR', 'legL', 'legR', 'torso']);
  });

  it('mọi lát cắt đều có nửa chiều rộng dương', () => {
    const s = bodyShapeOf(check());
    for (const part of s.parts) {
      for (const slice of part.slices) {
        expect(slice.half).toBeGreaterThan(0);
      }
    }
  });

  it('tính BMI từ cân nặng và chiều cao khi bản ghi không có', () => {
    const s = bodyShapeOf(check({ bmi: 0, kg: 81 }), 180);
    // 81 / 1.8^2 = 25.0
    expect(s.bmi).toBe(25);
  });

  it('nhiều mỡ hơn thì eo và bụng rộng hơn', () => {
    const lean = bodyShapeOf(check({ fatPct: 12 }));
    const fat = bodyShapeOf(check({ fatPct: 32 }));
    // lát cắt eo (y ≈ 0.342) và bụng dưới (y ≈ 0.442)
    const waistOf = (s: ReturnType<typeof bodyShapeOf>) =>
      s.parts.find((p) => p.name === 'torso')!.slices.find((x) => x.y > 0.33 && x.y < 0.36)!.half;
    expect(waistOf(fat)).toBeGreaterThan(waistOf(lean));
  });

  it('nhiều cơ hơn thì vai rộng hơn', () => {
    const low = bodyShapeOf(check({ kg: 78, smm: 28 })); // ~35.9%
    const high = bodyShapeOf(check({ kg: 78, smm: 39 })); // 50%
    const shoulderOf = (s: ReturnType<typeof bodyShapeOf>) =>
      Math.max(...s.parts.find((p) => p.name === 'torso')!.slices.map((x) => x.half));
    expect(shoulderOf(high)).toBeGreaterThan(shoulderOf(low));
  });

  it('làm tròn số liệu hiển thị về 1 chữ số thập phân', () => {
    const s = bodyShapeOf(check({ kg: 78.44, fatPct: 20.96, smm: 34.44 }));
    expect(s.kg).toBe(78.4);
    expect(s.fatPct).toBe(21);
    expect(s.smm).toBe(34.4);
  });

  it('nhận xét đổi theo mức mỡ và cơ', () => {
    // 42/78 = 53.8% cơ, 11% mỡ
    expect(bodyShapeOf(check({ fatPct: 11, smm: 42 })).note).toBe('Rất gọn, cơ rõ nét');
    // 36/78 = 46.2% cơ, 30% mỡ -> nhiều cơ nhưng mỡ cao
    expect(bodyShapeOf(check({ fatPct: 30, smm: 36 })).note).toBe('Nhiều cơ, nhưng mỡ cần giảm');
    // 20/78 = 25.6% cơ, 32% mỡ -> ít cơ, nhiều mỡ
    expect(bodyShapeOf(check({ fatPct: 32, smm: 20 })).note).toBe('Cần tăng cơ và giảm mỡ');
  });

  it('số liệu InBody thật 14/09/2026 cho nhận xét có ích', () => {
    // 78.1 kg, SMM 34.4 (44%), mỡ 22.5%
    const s = bodyShapeOf(check({ kg: 78.1, smm: 34.4, fatPct: 22.5, bmi: 25.5 }), 175);
    expect(s.note).toBe('Cơ tốt nhưng còn mỡ — siết nhẹ là nét');
    expect(s.musclePct).toBe(44);
    expect(s.fatPct).toBe(22.5);
  });

  it('thiếu khối cơ thì báo chưa đủ số liệu', () => {
    expect(bodyShapeOf(check({ smm: 0 })).note).toBe('Chưa đủ số liệu để mô phỏng');
  });

  it('thiếu % mỡ vẫn dựng được hình, dùng mức mặc định', () => {
    const s = bodyShapeOf(check({ fatPct: 0 }));
    expect(s.ok).toBe(true);
    expect(s.fatPct).toBe(0);
    expect(s.parts).toHaveLength(5);
  });
});

describe('partPath', () => {
  it('trả về path khép kín', () => {
    const s = bodyShapeOf(check());
    const d = partPath(s.parts[0], 100, 150);
    expect(d.startsWith('M')).toBe(true);
    expect(d.endsWith('Z')).toBe(true);
  });

  it('path rỗng khi không đủ lát cắt', () => {
    expect(partPath({ name: 'torso', slices: [] }, 100, 150)).toBe('');
    expect(partPath({ name: 'torso', slices: [{ y: 0, half: 0.1 }] }, 100, 150)).toBe('');
  });

  it('không sinh toạ độ NaN', () => {
    const s = bodyShapeOf(check());
    for (const part of s.parts) {
      expect(partPath(part, 100, 150)).not.toContain('NaN');
    }
  });

  it('shapePath trả về path của thân', () => {
    const s = bodyShapeOf(check());
    expect(shapePath(s, 100, 150)).toBe(partPath(s.parts[0], 100, 150));
  });
});
