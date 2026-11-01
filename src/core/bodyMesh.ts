/**
 * Bảng ánh xạ SỐ ĐO -> HÌNH DÁNG 3D.
 *
 * Module thuần: chỉ trả về các đoạn (segment) với bán kính và vị trí,
 * không phụ thuộc Three.js, nên test được và dùng lại cho bản SVG.
 *
 * Hệ toạ độ: y tính theo đơn vị chiều cao (0 = gót, 1 = đỉnh đầu),
 * x là bán kính tính theo cùng đơn vị. Nơi dựng mesh chỉ cần nhân
 * với hằng số tỉ lệ.
 */

import {
  FAT_DISTRIBUTION,
  metricsOf,
  round1,
  type FatDistribution,
  type MetricsInput,
} from './body';
import type { Measurement } from './types';

/** Chiều cao chuẩn: 175 cm tương ứng scale 1.0. */
export const REF_HEIGHT_CM = 175;

/**
 * Bán kính tham chiếu (theo đơn vị chiều cao) cho người nam 175 cm,
 * 78 kg, 22,5% mỡ — tức đúng vector số liệu đang dùng. Mọi bán kính
 * khác được suy ra bằng cách cộng/trừ quanh mốc này.
 */
export const REF_RADII = {
  // Bán kính NGANG, đơn vị = chiều cao. Nam 175 cm, 78 kg, 22,5% mỡ.
  neck: 0.035,
  shoulder: 0.098, // rộng vai ~0,21 chiều cao (chuẩn giải phẫu nam)
  chest: 0.085,
  waist: 0.072,
  hip: 0.078,
  thigh: 0.049,
  calf: 0.036,
  upperArm: 0.031,
  forearm: 0.025,
} as const;

/** Khối nạc tham chiếu (kg) ứng với bộ bán kính trên. */
const REF_LEAN = 60.5;
/** Khối cơ xương (SMM) tham chiếu, kg. */
const REF_SMM = 34.4;
/** FFMI tham chiếu. */
const REF_FFMI = 19.8;

export type SegmentName = keyof typeof REF_RADII;

/** Đoạn đầu — vẽ riêng vì là hình cầu dẹt, không phải ống. */
export const HEAD = { y: 0.952, len: 0.125, r: 0.055 } as const;

export interface Segment {
  name: SegmentName;
  /** Chiều cao tâm đoạn, 0 = gót, 1 = đỉnh đầu. */
  y: number;
  /** Chiều dài đoạn theo trục y. */
  len: number;
  /** Bán kính ngang (nửa chiều rộng). */
  r: number;
  /** Bán kính trước-sau; khác r khi có vòng đo thật (elip nhẹ). */
  rz: number;
  /** Lệch ngang tâm: dùng cho tay/chân trái phải. */
  cx: number;
  /** Lệch trước-sau: tay lùi nhẹ ra sau để không bị thân che. */
  cz: number;
  /** Độ dày lớp mỡ cộng thêm, để tô màu ở lớp "Mỡ". */
  fatLayer: number;
  /** Mức đóng góp cơ, 0..1, để tô màu ở lớp "Cơ". */
  muscle: number;
}

export interface BodyModel {
  ok: boolean;
  /** Hệ số scale tổng thể so với chiều cao chuẩn. */
  scale: number;
  segments: Segment[];
  /** Bán kính vai, dùng để căn khung nhìn. */
  maxR: number;
  /** Số liệu đã dùng, để giao diện đối chiếu. */
  metrics: ReturnType<typeof metricsOf>;
  /** Vòng đo nào là số thật (để ghi "số đo thật"). */
  measured: Partial<Record<SegmentName, number>>;
}

/**
 * Vị trí tâm và chiều dài các đoạn theo giải phẫu nam trưởng thành,
 * tính theo tỉ lệ chiều cao (0 = gót, 1 = đỉnh đầu).
 *
 * Tỉ lệ tham chiếu (nam, 8 đầu): đầu 0,125 · cổ tới hông 0,30 ·
 * chân 0,47. Các đoạn chồng lên nhau ~3% để không hở khớp.
 *
 * `cx` là khoảng cách NGANG từ trục giữa. Tay phải nằm NGOÀI thân,
 * tức cx − r phải lớn hơn nửa rộng ngực, nếu không tay sẽ lọt vào
 * trong thân và hình trông như một khối đặc.
 */
const LAYOUT: Record<SegmentName, { y: number; len: number; cx: number; cz: number }> = {
  neck: { y: 0.878, len: 0.05, cx: 0, cz: 0 },
  shoulder: { y: 0.812, len: 0.08, cx: 0, cz: 0 },
  chest: { y: 0.723, len: 0.12, cx: 0, cz: 0 },
  waist: { y: 0.634, len: 0.09, cx: 0, cz: 0 },
  hip: { y: 0.545, len: 0.1, cx: 0, cz: 0 },
  // Hai chân tách hẳn ra: cx − r phải dương rõ rệt, nếu không sẽ dính.
  thigh: { y: 0.4, len: 0.22, cx: 0.058, cz: 0 },
  calf: { y: 0.185, len: 0.22, cx: 0.056, cz: 0.012 },
  // Tay duỗi xuôi, nằm ngoài thân: cx − r > nửa rộng ngực.
  upperArm: { y: 0.72, len: 0.19, cx: 0.128, cz: 0.055 },
  forearm: { y: 0.535, len: 0.18, cx: 0.148, cz: 0.05 },
};

/** Chỉ số cơ của từng đoạn: vai/ngực/lưng/tay/đùi nở theo FFMI. */
const MUSCLE_GAIN: Record<SegmentName, number> = {
  neck: 0.25,
  shoulder: 0.85,
  chest: 1.0,
  waist: 0.15,
  hip: 0.3,
  thigh: 0.7,
  calf: 0.4,
  upperArm: 0.9,
  forearm: 0.6,
};

/** Vùng nào nhận mỡ, theo hệ số cấu hình. */
const FAT_GAIN: Record<SegmentName, number> = {
  neck: 0.15,
  shoulder: 0.3,
  chest: 0.5,
  waist: 1.0,
  hip: 0.8,
  thigh: 0.75,
  calf: 0.2,
  upperArm: 0.3,
  forearm: 0.15,
};

export type BuildInput = MetricsInput;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Bán kính từ chu vi: r = C / 2π, hiệu chỉnh elip nhẹ (sâu hơn rộng). */
export function radiusFromCircumference(cm: number, heightCm: number, ellipse = 0.94): number {
  if (!cm || !heightCm) return 0;
  const r = cm / (2 * Math.PI) / heightCm;
  return r * ellipse;
}

/**
 * Dựng mô hình thân người từ số đo.
 *
 * Thứ tự ưu tiên bán kính:
 *   1. Vòng đo thật (nếu có) — luôn thắng
 *   2. Ước tính từ khối nạc (FFMI) + lớp mỡ
 */
export function buildBody(input: BuildInput): BodyModel {
  const gender = input.gender ?? 'male';
  const dist = FAT_DISTRIBUTION[gender];
  const metrics = metricsOf(input);
  const heightCm = metrics.heightCm || REF_HEIGHT_CM;
  const scale = heightCm / REF_HEIGHT_CM;

  const fatPct = metrics.fatPct;
  const ffmi = metrics.ffmi;

  /**
   * Mức cơ để nhân bán kính. KHÔNG dùng FFMI làm nguồn duy nhất vì
   * khối nạc = cân nặng − khối mỡ, nên cùng một người dù khai SMM
   * khác nhau thì FFMI vẫn y hệt. Vì vậy lấy thêm khối cơ (SMM) so
   * với mốc, để "khối cơ" thực sự đổi được hình dáng.
   */
  const ffmiDelta = (ffmi - REF_FFMI) * 0.035;
  // SMM so với mốc 34,4 kg; mỗi 10% lệch ~ 6,5% bán kính ở đoạn nhạy nhất.
  const smmRatio = metrics.muscleKg > 0 ? (metrics.muscleKg - REF_SMM) / REF_SMM : 0;
  // Khối nạc so với mốc, gộp chung vào mức cơ.
  const leanRatio = REF_LEAN > 0 ? (metrics.leanKg - REF_LEAN) / REF_LEAN : 0;
  // Độ dày lớp mỡ: so với 22,5% ở mốc, mỗi 1% lệch ~ 1,2% bán kính.
  const fatDelta = fatPct > 0 ? ((fatPct - 22.5) / 100) * 1.2 : 0;

  const measured: Partial<Record<SegmentName, number>> = {};
  const segments: Segment[] = (Object.keys(REF_RADII) as SegmentName[]).map((name) => {
    const base = REF_RADII[name];
    const layout = LAYOUT[name];

    // 1. Ước tính
    const muscleFactor =
      1 +
      ffmiDelta * MUSCLE_GAIN[name] +
      leanRatio * 0.25 * MUSCLE_GAIN[name] +
      smmRatio * 0.65 * MUSCLE_GAIN[name];
    const regionFat = fatWeightFor(name, dist);
    const fatFactor = 1 + fatDelta * FAT_GAIN[name] * (regionFat / 0.35);
    let r = base * muscleFactor * fatFactor;

    // 2. Số đo thật ghi đè
    const real = realCircumference(name, input);
    if (real && real.value > 0) {
      measured[name] = real.value;
      r = radiusFromCircumference(real.value, heightCm, real.ellipse);
    }

    r = clamp(r, base * 0.45, base * 2.1);

    return {
      name,
      y: layout.y,
      len: layout.len,
      cx: layout.cx,
      cz: layout.cz,
      r,
      rz: r * 0.92, // thân người dẹt trước-sau
      fatLayer: base * fatDelta * FAT_GAIN[name] * (regionFat / 0.35),
      muscle: clamp(0.35 + (ffmiDelta + smmRatio * 0.19) * 4 * MUSCLE_GAIN[name], 0, 1),
    };
  });

  return {
    ok: metrics.ok,
    scale,
    segments,
    maxR: Math.max(...segments.map((s) => s.r + Math.abs(s.cx))),
    metrics,
    measured,
  };
}

/** Vòng đo thật tương ứng với từng đoạn, kèm độ dẹt elip riêng. */
function realCircumference(
  name: SegmentName,
  input: BuildInput,
): { value: number; ellipse: number } | null {
  switch (name) {
    case 'neck': return input.neck ? { value: input.neck, ellipse: 0.95 } : null;
    case 'chest': return input.chest ? { value: input.chest, ellipse: 0.86 } : null;
    case 'waist': return input.waist ? { value: input.waist, ellipse: 0.88 } : null;
    case 'hip': return input.hip ? { value: input.hip, ellipse: 0.9 } : null;
    // Bắp tay đo lúc gập nên trừ bớt cho khớp chu vi vòng tay duỗi.
    case 'upperArm': return input.armFlexed ? { value: input.armFlexed * 0.92, ellipse: 1 } : null;
    case 'thigh': return input.thigh ? { value: input.thigh, ellipse: 0.95 } : null;
    case 'calf': return input.calf ? { value: input.calf, ellipse: 0.98 } : null;
    case 'shoulder': return null; // hiếm khi đo, cứ để ước tính
    case 'forearm': return null;
    default: return null;
  }
}

/** Hệ số mỡ của từng đoạn theo vùng cấu hình. */
function fatWeightFor(name: SegmentName, dist: FatDistribution): number {
  switch (name) {
    case 'waist': return dist.belly;
    case 'hip': return dist.hipThigh;
    case 'thigh': return dist.hipThigh;
    case 'chest': return dist.chestBack;
    case 'upperArm': return dist.arm;
    case 'forearm': return dist.arm;
    case 'calf': return dist.calf;
    default: return dist.chestBack;
  }
}

/** Mô hình rỗng, dùng khi chưa có số liệu. */
export function emptyBody(): BodyModel {
  return buildBody({ kg: 0, heightCm: REF_HEIGHT_CM });
}

/** Nhãn hiển thị và đơn vị của từng đoạn, cho bảng số liệu và hotspot. */
export const SEGMENT_LABEL: Record<SegmentName, string> = {
  neck: 'Cổ',
  shoulder: 'Vai',
  chest: 'Ngực',
  waist: 'Eo',
  hip: 'Hông',
  thigh: 'Đùi',
  calf: 'Bắp chân',
  upperArm: 'Bắp tay',
  forearm: 'Cẳng tay',
};

/** Tóm tắt số đo dạng câu, dùng cho aria-label của mô hình. */
export function describeBody(m: Measurement | null, heightCm: number): string {
  if (!m) return 'Chưa có số đo.';
  const parts = [`Cân nặng ${round1(m.weight)} kg`, `chiều cao ${heightCm} cm`];
  if (m.bodyFatPct) parts.push(`mỡ ${round1(m.bodyFatPct)}%`);
  if (m.muscleKg) parts.push(`cơ ${round1(m.muscleKg)} kg`);
  if (m.waist) parts.push(`eo ${round1(m.waist)} cm`);
  return parts.join(', ') + '.';
}
