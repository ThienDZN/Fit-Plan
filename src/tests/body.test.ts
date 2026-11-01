import { describe, expect, it } from 'vitest';
import {
  BODY_REF,
  FAT_DISTRIBUTION,
  goalWarning,
  katchMcArdle,
  latestMeasurement,
  metricsOf,
  mifflinStJeor,
  muscleConflict,
  navyFatPct,
  previousMeasurement,
  verdictOf,
} from '../core/body';
import type { Measurement } from '../core/types';

/**
 * Vector kiểm tra do người dùng đưa ra:
 * cao 175, nặng 78,1, mỡ 22,5%, cơ 34,4 kg, eo 85.
 * Mong đợi: BMI 25,5 · mỡ 17,6 · nạc 60,5 · FFMI ~19,8 · %cơ 44,0 · WHtR 0,49
 */
describe('metricsOf — vector người dùng', () => {
  const m = metricsOf({
    kg: 78.1,
    heightCm: 175,
    fatPct: 22.5,
    muscleKg: 34.4,
    waist: 85,
    hip: 95,
  });

  it('BMI = 25,5', () => expect(m.bmi).toBe(25.5));
  it('khối mỡ = 17,6 kg', () => expect(m.fatKg).toBe(17.6));
  it('khối nạc = 60,5 kg', () => expect(m.leanKg).toBe(60.5));
  it('FFMI ≈ 19,8', () => expect(m.ffmi).toBe(19.8));
  it('%cơ = 44,0', () => expect(m.musclePct).toBe(44));
  it('WHtR = 0,49', () => expect(m.whtr).toBe(0.49));
  it('WHR = 0,89', () => expect(m.whr).toBe(0.89));
  it('mỡ + nạc = cân nặng', () => expect(m.fatKg + m.leanKg).toBeCloseTo(78.1, 1));
});

describe('BMR', () => {
  it('Katch-McArdle từ khối nạc', () => {
    expect(katchMcArdle(60.5)).toBeCloseTo(370 + 21.6 * 60.5, 1);
  });
  it('ưu tiên BMR trên giấy nếu có', () => {
    const m = metricsOf({ kg: 78.1, heightCm: 175, fatPct: 22.5, bmr: 1730 });
    expect(m.bmr).toBe(1730);
    expect(m.bmrSource).toBe('paper');
  });
  it('không có BMR nhưng có khối nạc thì dùng Katch', () => {
    const m = metricsOf({ kg: 78.1, heightCm: 175, fatPct: 22.5 });
    expect(m.bmrSource).toBe('katch');
    expect(m.bmr).toBe(1677); // 370 + 21.6 × 60.5 = 1676.8
  });
  it('không có %mỡ thì dùng Mifflin-St Jeor', () => {
    const m = metricsOf({ kg: 80, heightCm: 175, age: 30, gender: 'male' });
    expect(m.bmrSource).toBe('mifflin');
    expect(m.bmr).toBe(Math.round(mifflinStJeor(80, 175, 30, 'male')));
  });
  it('nữ dùng hằng số khác nam', () => {
    expect(mifflinStJeor(60, 165, 30, 'female')).toBeLessThan(mifflinStJeor(60, 165, 30, 'male'));
  });
});

describe('US Navy (kiểm chéo, không phải số chính)', () => {
  it('ra giá trị hợp lý cho nam 175 cm, eo 85, cổ 38', () => {
    const v = navyFatPct(85, 38, 175);
    expect(v).toBeGreaterThan(8);
    expect(v).toBeLessThan(30);
  });
  it('eo lớn hơn thì %mỡ cao hơn', () => {
    expect(navyFatPct(100, 38, 175)).toBeGreaterThan(navyFatPct(85, 38, 175));
  });
  it('thiếu số đo thì trả 0', () => {
    expect(navyFatPct(85, undefined, 175)).toBe(0);
    expect(navyFatPct(undefined, 38, 175)).toBe(0);
  });
  it('eo nhỏ hơn cổ thì trả 0 thay vì NaN', () => {
    expect(navyFatPct(30, 40, 175)).toBe(0);
  });
});

describe('verdictOf — nhận xét trung tính', () => {
  it('cơ cao + nhiều mỡ -> siết nhẹ', () => {
    const v = verdictOf(23, 27);
    expect(v.code).toBe('muscularSoft');
    expect(v.text).toContain('siết nhẹ');
  });
  it('FFMI 19,8 (mức trung bình) + mỡ 22,5% -> nhánh mỡ trung bình', () => {
    // 19,8 < ngưỡng cao 22 nên KHÔNG được coi là "cơ tốt"
    expect(verdictOf(19.8, 22.5).code).toBe('soft');
  });
  it('nhiều mỡ ít cơ thì ưu tiên giảm mỡ', () => {
    expect(verdictOf(15, 30).code).toBe('heavy');
  });
  it('gọn nhiều cơ', () => {
    expect(verdictOf(23, 10).code).toBe('lean');
  });
  it('khá gầy', () => {
    expect(verdictOf(15, 8).code).toBe('thin');
  });
  it('thiếu số liệu thì không bịa', () => {
    expect(verdictOf(0, 0).code).toBe('unknown');
  });
  it('không chứa từ chẩn đoán y tế', () => {
    for (const [f, p] of [[19.8, 22.5], [15, 30], [23, 10], [15, 8], [18, 20]] as const) {
      const t = verdictOf(f, p).text.toLowerCase();
      expect(t).not.toMatch(/bệnh|chẩn đoán|triệu chứng|nguy hiểm|ung thư/);
    }
  });
});

describe('cảnh báo mục tiêu không lành mạnh', () => {
  it('BMI mục tiêu dưới 18,5 bị chặn', () => {
    expect(goalWarning(17, undefined)).toContain('18,5');
  });
  it('%mỡ mục tiêu quá thấp bị chặn', () => {
    expect(goalWarning(22, BODY_REF.fatMin - 2)).not.toBeNull();
  });
  it('mục tiêu hợp lý thì không cảnh báo', () => {
    expect(goalWarning(22, 15)).toBeNull();
  });
});

describe('khoảng hợp lệ và mâu thuẫn số liệu', () => {
  it('bắt mâu thuẫn khối cơ với %cơ lệch trên 2%', () => {
    // 34,4 / 78,1 = 44,0% — khai 30% thì lệch nhiều
    expect(muscleConflict(78.1, 34.4, 30)).not.toBeNull();
  });
  it('lệch trong 2% thì bỏ qua', () => {
    expect(muscleConflict(78.1, 34.4, 45)).toBeNull();
  });
  it('thiếu dữ liệu thì không cảnh báo', () => {
    expect(muscleConflict(78.1, undefined, 45)).toBeNull();
    expect(muscleConflict(78.1, 34.4, undefined)).toBeNull();
  });
});

describe('phân bổ mỡ cấu hình được', () => {
  it('nam dồn mỡ vào bụng nhiều nhất', () => {
    const f = FAT_DISTRIBUTION.male;
    expect(f.belly).toBeGreaterThan(f.hipThigh);
    expect(f.hipThigh).toBeGreaterThan(f.chestBack);
    expect(f.chestBack).toBeGreaterThan(f.arm);
    expect(f.arm).toBeGreaterThan(f.calf);
  });
  it('nữ dồn vào hông đùi nhiều hơn nam', () => {
    expect(FAT_DISTRIBUTION.female.hipThigh).toBeGreaterThan(FAT_DISTRIBUTION.male.hipThigh);
  });
});

describe('lấy số đo theo thời gian', () => {
  const list: Measurement[] = [
    { date: '2026-09-14', source: 'scale', weight: 78.1, bodyFatPct: 22.5 },
    { date: '2026-10-14', source: 'scale', weight: 76.0, bodyFatPct: 21.0 },
    { date: '2026-11-01', source: 'manual', weight: 74.9 },
  ];
  it('lấy bản mới nhất', () => {
    expect(latestMeasurement(list)?.date).toBe('2026-11-01');
  });
  it('lấy bản trước đó', () => {
    expect(previousMeasurement(list, '2026-11-01')?.date).toBe('2026-10-14');
  });
  it('bản đầu tiên không có bản trước', () => {
    expect(previousMeasurement(list, '2026-09-14')).toBeNull();
  });
  it('danh sách rỗng trả null', () => {
    expect(latestMeasurement([])).toBeNull();
  });
  it('không làm thay đổi mảng gốc', () => {
    const copy = [...list];
    latestMeasurement(list);
    expect(list).toEqual(copy);
  });
});
