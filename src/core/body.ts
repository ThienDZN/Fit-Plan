/**
 * Chỉ số cơ thể suy ra từ số đo — module THUẦN, không phụ thuộc React
 * hay Three.js, nên test được và dùng chung cho cả 3D lẫn SVG dự phòng.
 *
 * Quy ước: mọi hàm nhận số đo dạng số, trả 0 khi thiếu dữ liệu (không
 * trả NaN) để nơi gọi không phải kiểm tra lại.
 */

import type { BodyGoal, Gender, Measurement } from './types';

/** Hệ số phân bổ mỡ theo vùng, tuỳ chỉnh được ở một chỗ duy nhất. */
export interface FatDistribution {
  belly: number;
  hipThigh: number;
  chestBack: number;
  arm: number;
  calf: number;
}

export const FAT_DISTRIBUTION: Record<Gender, FatDistribution> = {
  male: { belly: 0.35, hipThigh: 0.25, chestBack: 0.15, arm: 0.1, calf: 0.05 },
  female: { belly: 0.22, hipThigh: 0.38, chestBack: 0.15, arm: 0.1, calf: 0.05 },
};

/** Ngưỡng tham chiếu cho nam trưởng thành. */
export const BODY_REF = {
  /** FFMI (kg/m²) ở mức khoẻ mạnh trung bình. */
  ffmiLow: 17,
  ffmiHigh: 22,
  /** % mỡ: gọn / trung bình / nhiều. */
  fatLow: 12,
  fatMid: 18,
  fatHigh: 25,
  /** Ngưỡng cảnh báo mục tiêu không lành mạnh. */
  bmiMin: 18.5,
  fatMin: 6,
};

/** Làm tròn tới 1 chữ số thập phân, tránh 60.499999 hiện thành 60.4. */
export const round1 = (v: number) => Math.round(v * 10) / 10;
/** Làm tròn 2 chữ số thập phân, dùng cho tỉ lệ như WHtR / WHR. */
export const round2 = (v: number) => Math.round(v * 100) / 100;

export interface BodyMetrics {
  /** Có đủ số liệu tối thiểu (cân nặng > 0) chưa. */
  ok: boolean;
  kg: number;
  heightCm: number;
  bmi: number;
  /** Khối mỡ (kg). */
  fatKg: number;
  /** Khối nạc (kg). */
  leanKg: number;
  /** Fat-Free Mass Index (kg/m²). */
  ffmi: number;
  /** % mỡ. */
  fatPct: number;
  /** % cơ so với cân nặng. */
  musclePct: number;
  /** Khối cơ (kg) — SMM nếu có, không thì suy từ %cơ. */
  muscleKg: number;
  bmr: number;
  /** Nguồn của BMR để giao diện nói rõ. */
  bmrSource: 'paper' | 'katch' | 'mifflin' | 'none';
  /** Eo / chiều cao. 0 nếu chưa có vòng eo. */
  whtr: number;
  /** Eo / hông. 0 nếu thiếu một trong hai. */
  whr: number;
}

/**
 * Katch-McArdle: BMR từ khối nạc, dùng khi cân không tự trả BMR.
 * Nguồn: Katch & McArdle, Exercise Physiology.
 */
export const katchMcArdle = (leanKg: number) => 370 + 21.6 * leanKg;

/**
 * Mifflin-St Jeor, dùng khi không có cả BMR lẫn % mỡ.
 * Nguồn: Mifflin et al. 1990.
 */
export function mifflinStJeor(kg: number, heightCm: number, age: number, gender: Gender) {
  const base = 10 * kg + 6.25 * heightCm - 5 * age;
  return gender === 'female' ? base - 161 : base + 5;
}

/**
 * Ước lượng % mỡ bằng công thức US Navy (Hodgdon & Beckett, 1984,
 * Naval Health Research Center). CHỈ dùng để KIỂM CHÉO, sai số vài %.
 *
 * Nam:  %mỡ = 495 / (1.0324 − 0.19077·log10(eo−cổ) + 0.15456·log10(cao)) − 450
 *
 * Trả 0 nếu thiếu số đo hoặc hiệu eo−cổ không dương (không log được).
 */
export function navyFatPct(waist?: number, neck?: number, heightCm?: number): number {
  if (!waist || !neck || !heightCm) return 0;
  const diff = waist - neck;
  if (diff <= 0) return 0;
  const denom = 1.0324 - 0.19077 * Math.log10(diff) + 0.15456 * Math.log10(heightCm);
  if (denom <= 0) return 0;
  return 495 / denom - 450;
}

export interface MetricsInput {
  kg: number;
  heightCm: number;
  age?: number;
  gender?: Gender;
  fatPct?: number;
  muscleKg?: number;
  musclePct?: number;
  bmr?: number;
  waist?: number;
  hip?: number;
  chest?: number;
  neck?: number;
  armFlexed?: number;
  thigh?: number;
  calf?: number;
}

/** Tính toàn bộ chỉ số suy ra từ một lần đo. */
export function metricsOf(m: MetricsInput): BodyMetrics {
  const kg = m.kg > 0 ? m.kg : 0;
  const heightCm = m.heightCm > 0 ? m.heightCm : 0;
  const hM = heightCm / 100;

  const bmi = kg > 0 && hM > 0 ? kg / (hM * hM) : 0;

  // % mỡ: ưu tiên số nhập, không có thì để 0 (không tự bịa).
  const fatPct = m.fatPct && m.fatPct > 0 ? m.fatPct : 0;
  const fatKg = kg > 0 && fatPct > 0 ? (kg * fatPct) / 100 : 0;

  // Khối cơ: SMM nhập tay, nếu không thì suy từ %cơ × cân nặng.
  const muscleKg = m.muscleKg && m.muscleKg > 0 ? m.muscleKg : 0;
  const musclePctInput = m.musclePct && m.musclePct > 0 ? m.musclePct : 0;

  // Khối nạc là phần còn lại sau khi trừ mỡ.
  const leanKg = kg > 0 && fatKg > 0 ? kg - fatKg : 0;
  const ffmi = leanKg > 0 && hM > 0 ? leanKg / (hM * hM) : 0;
  const musclePct = musclePctInput > 0 ? musclePctInput : kg > 0 && muscleKg > 0 ? (muscleKg / kg) * 100 : 0;

  let bmr = m.bmr && m.bmr > 0 ? m.bmr : 0;
  let bmrSource: BodyMetrics['bmrSource'] = bmr > 0 ? 'paper' : 'none';
  if (bmr === 0 && leanKg > 0) {
    bmr = Math.round(katchMcArdle(leanKg));
    bmrSource = 'katch';
  } else if (bmr === 0 && kg > 0 && heightCm > 0 && m.age) {
    bmr = Math.round(mifflinStJeor(kg, heightCm, m.age, m.gender ?? 'male'));
    bmrSource = 'mifflin';
  }

  return {
    ok: kg > 0,
    kg,
    heightCm,
    bmi: round1(bmi),
    fatKg: round1(fatKg),
    leanKg: round1(leanKg),
    ffmi: round1(ffmi),
    fatPct: round1(fatPct),
    musclePct: round1(musclePct),
    muscleKg: round1(muscleKg),
    bmr: Math.round(bmr),
    bmrSource,
    whtr: m.waist && heightCm > 0 ? round2(m.waist / heightCm) : 0,
    whr: m.waist && m.hip ? round2(m.waist / m.hip) : 0,
  };
}

/** Nhận xét ngắn, TRUNG TÍNH, không chẩn đoán y tế. */
export interface ShapeVerdict {
  /** Mã để giao diện chọn màu, không phải câu chữ. */
  code: 'lean' | 'muscularSoft' | 'soft' | 'heavy' | 'thin' | 'unknown';
  text: string;
}

/**
 * Bảng luật sinh nhận xét từ FFMI và % mỡ.
 * Thứ tự kiểm tra quan trọng: nặng nhất xét trước.
 */
export function verdictOf(ffmi: number, fatPct: number): ShapeVerdict {
  if (ffmi <= 0 || fatPct <= 0) return { code: 'unknown', text: 'Chưa đủ số liệu để nhận xét.' };

  const musc = ffmi >= BODY_REF.ffmiHigh ? 'high' : ffmi >= BODY_REF.ffmiLow ? 'mid' : 'low';
  const fat = fatPct >= BODY_REF.fatHigh ? 'high' : fatPct >= BODY_REF.fatMid ? 'mid' : fatPct >= BODY_REF.fatLow ? 'ok' : 'low';

  if (fat === 'high' && musc === 'high') {
    return { code: 'muscularSoft', text: 'Cơ tốt nhưng còn mỡ — siết nhẹ là nét.' };
  }
  if (fat === 'high') return { code: 'heavy', text: 'Còn khá nhiều mỡ — giảm mỡ là ưu tiên.' };
  if (fat === 'mid' && musc === 'high') return { code: 'muscularSoft', text: 'Cơ tốt, mỡ trung bình — siết nhẹ là rõ nét.' };
  if (fat === 'mid') return { code: 'soft', text: 'Mỡ ở mức trung bình — tập đều sẽ gọn hơn.' };
  if (musc === 'high') return { code: 'lean', text: 'Gọn và nhiều cơ — giữ nhịp này.' };
  if (musc === 'mid') return { code: 'lean', text: 'Dáng cân đối — tăng cơ nhẹ là đẹp hơn.' };
  if (fat === 'low') return { code: 'thin', text: 'Khá gầy — nên tăng cơ và ăn đủ.' };
  return { code: 'lean', text: 'Dáng gọn — tăng cơ nhẹ là đẹp hơn.' };
}

/** Cảnh báo mục tiêu không lành mạnh. Trả null nếu mục tiêu ổn. */
export function goalWarning(goalBmi: number, goalFatPct?: number): string | null {
  if (goalBmi > 0 && goalBmi < BODY_REF.bmiMin) {
    return 'BMI mục tiêu dưới 18,5 — quá gầy, không nên theo đuổi.';
  }
  if (goalFatPct && goalFatPct > 0 && goalFatPct < BODY_REF.fatMin) {
    return '% mỡ mục tiêu quá thấp cho sức khoẻ.';
  }
  return null;
}

/**
 * Mục tiêu có nên vẽ hình không. Chỉ trả về lý do khi CHẮC CHẮN
 * không lành mạnh, để không chặn oan người có số đo thật thấp.
 */
export function goalBlocked(
  goal: BodyGoal,
  heightCm: number,
  current?: { weight?: number; bodyFatPct?: number } | null,
): string | null {
  const bmi = heightCm > 0 && goal.weight ? goal.weight / (heightCm / 100) ** 2 : 0;
  const warn = goalWarning(bmi, goal.bodyFatPct);
  if (warn) return warn;

  // Giảm quá 25% cân nặng hiện tại là mục tiêu cực đoan.
  if (goal.weight && current?.weight && goal.weight < current.weight * 0.75) {
    return 'Mục tiêu giảm hơn 25% cân nặng hiện tại — quá xa, nên chia thành nhiều mốc.';
  }
  // Mục tiêu % mỡ thấp hơn hiện tại quá nhiều cũng là dấu hiệu không thực tế.
  if (goal.bodyFatPct && current?.bodyFatPct && goal.bodyFatPct < current.bodyFatPct - 15) {
    return 'Mục tiêu giảm hơn 15 điểm % mỡ — nên chia thành nhiều mốc.';
  }
  // Vòng eo mục tiêu nhỏ hơn 40 cm là không khả thi.
  if (goal.waist && goal.waist < 50) {
    return 'Vòng eo mục tiêu dưới 50 cm — không khả thi.';
  }
  return null;
}

/** Khoảng hợp lệ khi nhập, dùng chung cho form và test. */
export const RANGES = {
  weight: [20, 400] as const,
  height: [100, 250] as const,
  fatPct: [3, 60] as const,
  muscleKg: [1, 100] as const,
  waist: [40, 200] as const,
  chest: [50, 200] as const,
  hip: [50, 200] as const,
  neck: [20, 80] as const,
  armFlexed: [15, 80] as const,
  thigh: [25, 120] as const,
  calf: [15, 80] as const,
};

/**
 * Kiểm tra mâu thuẫn giữa khối cơ và %cơ.
 * Lệch trên 2 điểm phần trăm thì cảnh báo (không chặn lưu).
 */
export function muscleConflict(kg: number, muscleKg?: number, musclePct?: number): string | null {
  if (!kg || !muscleKg || !musclePct) return null;
  const fromKg = (muscleKg / kg) * 100;
  if (Math.abs(fromKg - musclePct) > 2) {
    return `Khối cơ ${round1(muscleKg)} kg tương ứng ${round1(fromKg)}% cân nặng, lệch với ${round1(musclePct)}% đã nhập.`;
  }
  return null;
}

/** Lấy giá trị mới nhất từ danh sách số đo (sắp theo ngày tăng dần). */
export function latestMeasurement(list: Measurement[]): Measurement | null {
  if (list.length === 0) return null;
  return [...list].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))[list.length - 1];
}

/** Lần đo ngay trước một ngày cho trước, để tính mức thay đổi. */
export function previousMeasurement(list: Measurement[], date: string): Measurement | null {
  const before = list.filter((m) => m.date < date).sort((a, b) => (a.date < b.date ? -1 : 1));
  return before.length ? before[before.length - 1] : null;
}
