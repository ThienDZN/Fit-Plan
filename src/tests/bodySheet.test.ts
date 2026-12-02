import { describe, expect, it } from 'vitest';
import { measuredAt, parseBodySheet, readDateTime, readSegments } from '../core/bodySheet';

const NOW = new Date(2026, 11, 3, 10, 0, 0);

const EN = `
InBody 270
ID  Minh   Height 175cm  Age 30  Gender Male   Test Date / Time 2026.12.02. 08:15
Body Composition Analysis
Total Body Water 41.2 (38.4 ~ 46.9) L
Body Fat Mass 15.0 kg
Weight 55 70 85 100 115 130 145 160 175 190 205   71.0 (57.5 ~ 77.8) kg
Skeletal Muscle Mass 70 80 90 100 110 120 130 140 150 160 170   31.2 (28.3 ~ 34.6) kg
Obesity Analysis
BMI 23.2 (18.5 ~ 25.0) kg/m2
PBF 21.3 (10.0 ~ 20.0) %
Basal Metabolic Rate 1,685 kcal
`;

describe('parseBodySheet: phiếu tiếng Anh', () => {
  const r = parseBodySheet(EN, NOW);

  it('đọc đủ 5 chỉ số, bỏ qua thang đo in cùng dòng', () => {
    expect(r.kg).toBe(71);
    expect(r.smm).toBe(31.2);
    expect(r.fatPct).toBe(21.3);
    expect(r.bmi).toBe(23.2);
    expect(r.bmr).toBe(1685);
    expect(r.found).toBe(5);
  });

  it('không nhầm khối lượng mỡ (kg) với % mỡ, không nhầm tổng nước với cân nặng', () => {
    expect(r.fatPct).not.toBe(15);
    expect(r.kg).not.toBe(41.2);
  });

  it('lấy đúng ngày giờ đo trên phiếu', () => {
    expect(r.date).toBe('2026-12-02');
    expect(r.time).toBe('08:15');
  });
});

describe('parseBodySheet: phiếu tiếng Việt, số ở dòng kế, dấu phẩy thập phân', () => {
  const VI = `
Ngày đo: 02/12/2026 19:40
Cân nặng
70,5 kg
Khối lượng cơ xương 30,2 kg
Tỷ lệ mỡ cơ thể 22,4 %
Chỉ số khối cơ thể (BMI) 23,1
Chuyển hóa cơ bản 1620 kcal
`;
  const r = parseBodySheet(VI, NOW);

  it('đọc được dù nhãn tiếng Việt và số xuống dòng', () => {
    expect(r).toMatchObject({ kg: 70.5, smm: 30.2, fatPct: 22.4, bmi: 23.1, bmr: 1620, found: 5 });
  });

  it('ngày dạng ngày/tháng/năm và giờ buổi tối', () => {
    expect(r.date).toBe('2026-12-02');
    expect(r.time).toBe('19:40');
  });
});

describe('parseBodySheet: bỏ giá trị vô lý', () => {
  it('số ngoài khoảng hợp lý bị bỏ, không đoán bừa', () => {
    const r = parseBodySheet('Weight 7.1 kg\nBMI 99.9\nPBF 120.5 %\nBMR 120', NOW);
    expect(r.kg).toBeUndefined();
    expect(r.bmi).toBeUndefined();
    expect(r.fatPct).toBeUndefined();
    expect(r.bmr).toBeUndefined();
    expect(r.found).toBe(0);
  });

  it('văn bản rỗng không lỗi', () => {
    expect(parseBodySheet('', NOW)).toEqual({ found: 0 });
  });
});

describe('readDateTime', () => {
  it('nhiều định dạng ngày', () => {
    expect(readDateTime('Date: 2026-11-28 07:05', NOW)).toEqual({ date: '2026-11-28', time: '07:05' });
    expect(readDateTime('28/11/2026', NOW).date).toBe('2026-11-28');
    expect(readDateTime('11/28/2026', NOW).date).toBe('2026-11-28'); // tháng > 12 ở vị trí thứ hai → tháng/ngày
    expect(readDateTime('Test 28 Nov 2026 6:30 PM', NOW)).toEqual({ date: '2026-11-28', time: '18:30' });
    expect(readDateTime('Nov 28, 2026', NOW).date).toBe('2026-11-28');
  });

  it('ngày ở tương lai xa hoặc quá cũ bị coi là đọc sai', () => {
    expect(readDateTime('2030.01.01 10:00', NOW).date).toBeUndefined();
    expect(readDateTime('2009.01.01', NOW).date).toBeUndefined();
  });

  it('ưu tiên ngày nằm cạnh chữ Date/Time hơn ngày sinh', () => {
    const t = 'Birth 1995.04.12\nTest Date / Time 2026.12.02. 08:15';
    expect(readDateTime(t, NOW)).toEqual({ date: '2026-12-02', time: '08:15' });
  });

  it('measuredAt: có giờ thì dùng giờ, không có thì giữa trưa', () => {
    expect(new Date(measuredAt('2026-12-02', '08:15')).getHours()).toBe(8);
    expect(new Date(measuredAt('2026-12-02')).getHours()).toBe(12);
  });
});

describe('readSegments', () => {
  const SEG = [
    'Segmental Lean Analysis',
    'Right Arm 3.12 kg 98.0%',
    'Left Arm 3.05 kg 95.6%',
    'Trunk 24.1 kg 101.2%',
    'Right Leg 9.2 kg 88.4%',
    'Left Leg 9.1 kg 87.9%',
    'Segmental Fat Analysis',
    'Right Arm 1.1 kg 118.0%',
    'Left Arm 1.2 kg 121.5%',
    'Trunk 8.9 kg 152.3%',
    'Right Leg 2.2 kg 110.0%',
    'Left Leg 2.3 kg 112.4%',
  ];

  it('tách cơ nạc và mỡ theo tiêu đề từng khối', () => {
    const s = readSegments(SEG)!;
    expect(s.trunk).toEqual({ lean: 101.2, fat: 152.3 });
    expect(s.legR).toEqual({ lean: 88.4, fat: 110 });
    expect(s.armL).toEqual({ lean: 95.6, fat: 121.5 });
  });

  it('không có tiêu đề thì khối đầu là cơ nạc, khối sau là mỡ', () => {
    const lines = SEG.filter((l) => !/Segmental/.test(l));
    const s = readSegments(lines)!;
    expect(s.trunk).toEqual({ lean: 101.2, fat: 152.3 });
  });

  it('parseBodySheet gắn seg vào kết quả; không có thì bỏ trống', () => {
    expect(parseBodySheet(SEG.join('\n'), NOW).seg?.trunk?.fat).toBe(152.3);
    expect(parseBodySheet(EN, NOW).seg).toBeUndefined();
  });
});
