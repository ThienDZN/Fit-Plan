import { describe, expect, it } from 'vitest';
import { buildBody, radiusFromCircumference, REF_HEIGHT_CM, describeBody, SEGMENT_LABEL } from '../core/bodyMesh';
import type { SegmentName } from '../core/bodyMesh';

const BASE = {
  kg: 78.1,
  heightCm: 175,
  fatPct: 22.5,
  muscleKg: 34.4,
  waist: 85,
  hip: 95,
};

const seg = (m: ReturnType<typeof buildBody>, n: SegmentName) => m.segments.find((s) => s.name === n)!;

describe('radiusFromCircumference', () => {
  it('r = C / 2π / cao, có hiệu chỉnh elip', () => {
    // eo 85 cm, cao 175 -> 85/(2π)/175 = 0.0773; ×0.94 = 0.0727
    expect(radiusFromCircumference(85, 175)).toBeCloseTo(0.0727, 3);
  });
  it('thiếu dữ liệu thì trả 0', () => {
    expect(radiusFromCircumference(0, 175)).toBe(0);
    expect(radiusFromCircumference(85, 0)).toBe(0);
  });
  it('vòng to hơn thì bán kính lớn hơn', () => {
    expect(radiusFromCircumference(100, 175)).toBeGreaterThan(radiusFromCircumference(85, 175));
  });
});

describe('buildBody — cấu trúc', () => {
  const m = buildBody(BASE);
  it('đủ 9 đoạn', () => expect(m.segments).toHaveLength(9));
  it('có đủ tên đoạn mong đợi', () => {
    const names = m.segments.map((s) => s.name).sort();
    expect(names).toEqual(['calf', 'chest', 'forearm', 'hip', 'neck', 'shoulder', 'thigh', 'upperArm', 'waist']);
  });
  it('mọi bán kính đều dương và trong khoảng hợp lý', () => {
    for (const s of m.segments) {
      expect(s.r).toBeGreaterThan(0);
      expect(s.r).toBeLessThan(0.25);
    }
  });
  it('scale = chiều cao / 175', () => {
    expect(buildBody({ ...BASE, heightCm: 175 }).scale).toBe(1);
    expect(buildBody({ ...BASE, heightCm: 160 }).scale).toBeCloseTo(160 / REF_HEIGHT_CM, 4);
  });
  it('thứ tự từ trên xuống: cổ cao hơn eo, eo cao hơn đùi', () => {
    expect(seg(m, 'neck').y).toBeGreaterThan(seg(m, 'waist').y);
    expect(seg(m, 'waist').y).toBeGreaterThan(seg(m, 'thigh').y);
    expect(seg(m, 'thigh').y).toBeGreaterThan(seg(m, 'calf').y);
  });
  it('tay lệch ra hai bên, chân cũng vậy', () => {
    expect(Math.abs(seg(m, 'upperArm').cx)).toBeGreaterThan(0);
    expect(Math.abs(seg(m, 'thigh').cx)).toBeGreaterThan(0);
    expect(seg(m, 'waist').cx).toBe(0);
  });
  it('không có đoạn nào nằm ngoài 0..1', () => {
    for (const s of m.segments) {
      expect(s.y - s.len / 2).toBeGreaterThanOrEqual(0);
      expect(s.y + s.len / 2).toBeLessThanOrEqual(1);
    }
  });
});

describe('hình dáng ĐỔI THẬT theo số đo (không chỉ đổi kích thước)', () => {
  it('vòng eo nhập tay ghi đè ước tính', () => {
    const small = buildBody({ ...BASE, waist: 70 });
    const big = buildBody({ ...BASE, waist: 120 });
    expect(seg(big, 'waist').r).toBeGreaterThan(seg(small, 'waist').r * 1.5);
  });
  it('vòng eo thật thắng cả khi %mỡ cao', () => {
    const fitButWide = buildBody({ ...BASE, fatPct: 10, waist: 110 });
    const fatButNarrow = buildBody({ ...BASE, fatPct: 45, waist: 70 });
    expect(seg(fitButWide, 'waist').r).toBeGreaterThan(seg(fatButNarrow, 'waist').r);
  });
  it('%mỡ cao làm eo to ra khi KHÔNG có vòng đo', () => {
    const lean = buildBody({ kg: 78.1, heightCm: 175, fatPct: 8, muscleKg: 34.4 });
    const chubby = buildBody({ kg: 78.1, heightCm: 175, fatPct: 40, muscleKg: 34.4 });
    expect(seg(chubby, 'waist').r).toBeGreaterThan(seg(lean, 'waist').r);
  });
  it('%mỡ tăng làm eo to NHIỀU HƠN bắp chân (đúng hệ số phân bổ)', () => {
    const lean = buildBody({ kg: 78.1, heightCm: 175, fatPct: 8, muscleKg: 34.4 });
    const chubby = buildBody({ kg: 78.1, heightCm: 175, fatPct: 40, muscleKg: 34.4 });
    const waistGain = seg(chubby, 'waist').r / seg(lean, 'waist').r;
    const calfGain = seg(chubby, 'calf').r / seg(lean, 'calf').r;
    expect(waistGain).toBeGreaterThan(calfGain);
  });
  it('khối cơ cao làm vai/ngực/tay nở ra', () => {
    const weak = buildBody({ kg: 78.1, heightCm: 175, fatPct: 22.5, muscleKg: 28 });
    const strong = buildBody({ kg: 78.1, heightCm: 175, fatPct: 22.5, muscleKg: 45 });
    expect(seg(strong, 'shoulder').r).toBeGreaterThan(seg(weak, 'shoulder').r);
    expect(seg(strong, 'chest').r).toBeGreaterThan(seg(weak, 'chest').r);
    expect(seg(strong, 'upperArm').r).toBeGreaterThan(seg(weak, 'upperArm').r);
  });
  it('cơ tăng ở vai nhiều hơn ở bụng (vai nhạy với cơ hơn)', () => {
    const weak = buildBody({ kg: 78.1, heightCm: 175, fatPct: 20, muscleKg: 28 });
    const strong = buildBody({ kg: 78.1, heightCm: 175, fatPct: 20, muscleKg: 45 });
    const shoulderGain = seg(strong, 'shoulder').r / seg(weak, 'shoulder').r;
    const waistGain = seg(strong, 'waist').r / seg(weak, 'waist').r;
    expect(shoulderGain).toBeGreaterThan(waistGain);
  });
  it('bán kính bị chặn để không ra hình quái dị', () => {
    const extreme = buildBody({ kg: 300, heightCm: 140, fatPct: 60, waist: 200, chest: 200 });
    for (const s of extreme.segments) expect(s.r).toBeLessThan(0.25);
  });
});

describe('đánh dấu số đo thật', () => {
  it('chỉ đánh dấu những vòng đo được nhập', () => {
    const m = buildBody({ ...BASE, waist: 85, neck: 38 });
    expect(m.measured.waist).toBe(85);
    expect(m.measured.neck).toBe(38);
    expect(m.measured.forearm).toBeUndefined();
  });
  it('không nhập vòng nào thì không đánh dấu gì', () => {
    const m = buildBody({ kg: 78.1, heightCm: 175, fatPct: 22.5 });
    expect(Object.keys(m.measured)).toHaveLength(0);
  });
});

describe('lớp mỡ và mức cơ', () => {
  it('lớp mỡ dày hơn khi %mỡ cao', () => {
    const lean = buildBody({ kg: 78.1, heightCm: 175, fatPct: 8, muscleKg: 34.4 });
    const chubby = buildBody({ kg: 78.1, heightCm: 175, fatPct: 40, muscleKg: 34.4 });
    expect(seg(chubby, 'waist').fatLayer).toBeGreaterThan(seg(lean, 'waist').fatLayer);
  });
  it('mức cơ luôn nằm trong 0..1', () => {
    for (const f of [5, 22.5, 55]) {
      for (const s of buildBody({ ...BASE, fatPct: f }).segments) {
        expect(s.muscle).toBeGreaterThanOrEqual(0);
        expect(s.muscle).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe('dự phòng', () => {
  it('chưa có cân nặng thì ok = false nhưng vẫn dựng được hình', () => {
    const m = buildBody({ kg: 0, heightCm: 175 });
    expect(m.ok).toBe(false);
    expect(m.segments).toHaveLength(9);
    for (const s of m.segments) expect(s.r).toBeGreaterThan(0);
  });
  it('thiếu chiều cao thì dùng mốc 175', () => {
    expect(buildBody({ kg: 78, heightCm: 0 }).scale).toBe(1);
  });
  it('không có số đo thì vẫn có câu mô tả', () => {
    expect(describeBody(null, 175)).toBe('Chưa có số đo.');
  });
  it('câu mô tả có đủ số liệu', () => {
    const t = describeBody({ date: '2026-11-01', source: 'scale', weight: 78.1, bodyFatPct: 22.5, muscleKg: 34.4, waist: 85 }, 175);
    expect(t).toContain('78.1 kg');
    expect(t).toContain('22.5%');
    expect(t).toContain('eo 85 cm');
  });
});

describe('nhãn đoạn', () => {
  it('mọi đoạn đều có nhãn tiếng Việt', () => {
    for (const s of buildBody(BASE).segments) {
      expect(SEGMENT_LABEL[s.name]).toBeTruthy();
    }
  });
});
