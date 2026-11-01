import { smmPct } from './bodyCheck';
import type { BodyCheck } from './types';

/**
 * Mô phỏng dáng người từ số liệu InBody.
 *
 * Ý tưởng: dựng hình bóng người từ các "lát cắt" ngang xếp chồng theo
 * chiều cao cơ thể. Mỗi lát có nửa chiều rộng riêng, điều chỉnh bởi
 * % mỡ (eo, bụng to ra) và % cơ (vai, ngực, đùi nở ra). Nhờ vậy hình
 * đổi dáng thật khi số liệu đổi, không phải chỉ đổi kích thước.
 */

/** Tỉ lệ cơ thể dùng để vẽ, đã chuẩn hoá về 0..1 theo chiều cao. */
export interface BodyShape {
  /** Có đủ số liệu để mô phỏng chưa. */
  ok: boolean;
  /** Chiều cao hiển thị của hình (luôn 1, giữ chỗ). */
  height: number;
  /** Nửa chiều rộng lớn nhất (vai), dùng để căn khung vẽ. */
  maxHalf: number;
  /** Các mảnh rời: thân+đầu+tay, chân trái, chân phải. */
  parts: BodyPart[];
  /** Chỉ số đọc được: BMI, %mỡ, %cơ, khối cơ (kg). */
  bmi: number;
  fatPct: number;
  musclePct: number;
  smm: number;
  kg: number;
  /** Nhận xét ngắn về dáng. */
  note: string;
}

/** Một lát cắt ngang của cơ thể. */
export interface Slice {
  /** Vị trí theo chiều cao, 0 = đỉnh đầu, 1 = gót chân. */
  y: number;
  /** Nửa chiều rộng, tính theo cùng đơn vị với height. */
  half: number;
  /** Độ lệch tâm (bụng phình ra trước), 0 = cân đối. */
  bulge?: number;
  /** Lệch ngang tâm mảnh, dùng cho hai chân. */
  cx?: number;
}

/** Một mảnh rời của hình bóng. */
export interface BodyPart {
  name: 'torso' | 'legL' | 'legR' | 'armL' | 'armR';
  slices: Slice[];
}

/** Ngưỡng tham chiếu cho nam trưởng thành, dùng để quy đổi độ "nở". */
const REF = {
  fatLow: 10,
  fatHigh: 32,
  muscleLow: 36,
  muscleHigh: 50,
  bmiLow: 18.5,
  bmiHigh: 32,
};

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

/**
 * Dựng dáng người từ một bản ghi InBody.
 *
 * @param check Bản ghi gần nhất; `kg` bắt buộc, các chỉ số khác có thể 0.
 * @param fallbackHeightCm Dùng khi bản ghi không có chiều cao.
 */
export function bodyShapeOf(check: BodyCheck | null, fallbackHeightCm = 170): BodyShape {
  const empty: BodyShape = {
    ok: false,
    height: 1,
    maxHalf: 0.19,
    parts: [],
    bmi: 0,
    fatPct: 0,
    musclePct: 0,
    smm: 0,
    kg: 0,
    note: '',
  };
  if (!check || !(check.kg > 0)) return empty;

  const heightM = Math.max(1.2, fallbackHeightCm / 100);
  const fatPct = check.fatPct > 0 ? check.fatPct : 0;
  const smm = check.smm > 0 ? check.smm : 0;
  const musclePct = smm > 0 ? smmPct(check) : 0;
  const bmi = check.bmi > 0 ? check.bmi : check.kg / (heightM * heightM);

  // 0..1: mức mỡ và mức cơ so với khoảng tham chiếu
  const fat = fatPct > 0 ? clamp((fatPct - REF.fatLow) / (REF.fatHigh - REF.fatLow)) : 0.45;
  const mus = musclePct > 0 ? clamp((musclePct - REF.muscleLow) / (REF.muscleHigh - REF.muscleLow)) : 0.4;
  // BMI kéo cả người to/nhỏ, nhưng tác động yếu hơn %mỡ
  const bulk = clamp((bmi - REF.bmiLow) / (REF.bmiHigh - REF.bmiLow));

  // Hệ số chính
  const shoulder = 0.168 * (1 + 0.30 * mus + 0.10 * bulk);
  const chest = 0.150 * (1 + 0.22 * mus + 0.16 * bulk);
  const waist = 0.088 * (1 + 0.75 * fat + 0.20 * bulk);
  const belly = 0.094 * (1 + 0.95 * fat + 0.18 * bulk);
  const hip = 0.108 * (1 + 0.35 * fat + 0.14 * bulk);
  const thigh = 0.062 * (1 + 0.30 * fat + 0.10 * bulk);
  const calf = 0.044 * (1 + 0.18 * fat + 0.10 * bulk);
  const neck = 0.040 * (1 + 0.18 * fat + 0.06 * bulk);
  const arm = 0.032 * (1 + 0.20 * fat + 0.22 * mus);

  // Độ phình bụng ra trước: rõ khi nhiều mỡ
  const bulge = 0.55 * fat;

  // ---- Thân + đầu + tay: một mảnh liền
  const torso: Slice[] = [
    { y: 0.022, half: 0.031 }, // đỉnh đầu
    { y: 0.052, half: 0.053 }, // trán
    { y: 0.092, half: 0.057 }, // gò má
    { y: 0.124, half: 0.046 }, // cằm
    { y: 0.150, half: neck }, // cổ
    { y: 0.168, half: shoulder * 0.72 },
    { y: 0.186, half: shoulder }, // vai
    { y: 0.212, half: shoulder * 0.985 },
    { y: 0.252, half: chest, bulge: 0.05 },
    { y: 0.298, half: chest * 0.955, bulge: 0.08 },
    { y: 0.342, half: waist, bulge: 0.16 }, // eo
    { y: 0.392, half: waist * 1.02, bulge: 0.30 },
    { y: 0.442, half: belly, bulge }, // bụng dưới
    { y: 0.486, half: hip, bulge: bulge * 0.6 },
    { y: 0.522, half: hip * 0.985 }, // hông
    { y: 0.552, half: hip * 0.90 }, // đáy chậu
  ];

  // ---- Hai chân: mảnh riêng, tách ra từ đáy chậu
  const hipX = thigh * 1.02;
  const mk = (cx: number): Slice[] => [
    { y: 0.534, half: thigh * 0.80, cx }, // nối vào hông
    { y: 0.578, half: thigh * 1.02, cx },
    { y: 0.648, half: thigh * 0.97, cx },
    { y: 0.712, half: thigh * 0.78, cx },
    { y: 0.748, half: thigh * 0.60, cx }, // đầu gối
    { y: 0.796, half: calf * 1.06, cx }, // bắp chân
    { y: 0.852, half: calf * 0.84, cx },
    { y: 0.908, half: calf * 0.48, cx }, // cổ chân
    { y: 0.944, half: calf * 0.40, cx },
    { y: 0.966, half: calf * 0.56, cx }, // bàn chân
  ];

  // ---- Hai tay: buông dọc thân, hơi chếch ra ngoài
  const mkArm = (cx: number): Slice[] => [
    { y: 0.196, half: arm * 1.15, cx }, // vai (deltoid)
    { y: 0.240, half: arm, cx },
    { y: 0.300, half: arm * 0.94, cx }, // bắp tay
    { y: 0.352, half: arm * 0.78, cx }, // khuỷu
    { y: 0.404, half: arm * 0.86, cx }, // cẳng tay
    { y: 0.462, half: arm * 0.66, cx }, // cổ tay
    { y: 0.502, half: arm * 0.78, cx }, // bàn tay
    { y: 0.528, half: arm * 0.60, cx },
  ];

  const parts: BodyPart[] = [
    { name: 'armL', slices: mkArm(-(shoulder * 1.14)) },
    { name: 'armR', slices: mkArm(shoulder * 1.14) },
    { name: 'legL', slices: mk(-hipX) },
    { name: 'legR', slices: mk(hipX) },
    { name: 'torso', slices: torso },
  ];
  const slices = torso;

  const maxHalf = Math.max(
    ...slices.map((s) => s.half),
    shoulder * 1.14 + arm * 1.15,
  );

  return {
    ok: true,
    height: 1,
    maxHalf,
    parts,
    bmi: Math.round(bmi * 10) / 10,
    fatPct: Math.round(fatPct * 10) / 10,
    musclePct: Math.round(musclePct * 10) / 10,
    smm: Math.round(smm * 10) / 10,
    kg: Math.round(check.kg * 10) / 10,
    note: shapeNote(fatPct, musclePct, smm > 0),
  };
}

/**
 * Nhận xét ngắn, dùng cho nhãn dưới hình.
 *
 * Xét hai chiều độc lập: mức mỡ và mức cơ, rồi ghép thành một câu
 * nói rõ đang mạnh ở đâu và cần cải thiện gì.
 */
function shapeNote(fatPct: number, musclePct: number, hasMuscle: boolean): string {
  if (!hasMuscle || fatPct <= 0) return 'Chưa đủ số liệu để mô phỏng';

  // Ngưỡng tham chiếu cho nam trưởng thành
  const fatLow = fatPct < 18;
  const fatHigh = fatPct >= 25;
  const fatMid = !fatLow && !fatHigh;
  const musHigh = musclePct >= 42;
  const musMid = musclePct >= 36;

  if (fatLow && musHigh) return 'Rất gọn, cơ rõ nét';
  if (fatMid && musHigh) return 'Cơ tốt nhưng còn mỡ — siết nhẹ là nét';
  if (fatHigh && musHigh) return 'Nhiều cơ, nhưng mỡ cần giảm';
  if (fatLow && musMid) return 'Cân đối, thêm cơ sẽ đẹp hơn';
  if (fatLow) return 'Người gọn, cần tăng cơ';
  if (fatHigh && !musMid) return 'Cần tăng cơ và giảm mỡ';
  if (fatHigh) return 'Còn mỡ, siết thêm sẽ nét hơn';
  return 'Trung bình, tập đều sẽ lên nhanh';
}

/**
 * Chuyển các lát cắt thành path SVG khép kín.
 *
 * Vẽ nửa trái từ trên xuống rồi nửa phải từ dưới lên, nối bằng đường
 * cong mượt (Catmull-Rom đổi sang Bezier) để mép không bị gãy khúc.
 *
 * @param shape Dáng người cần vẽ.
 * @param w Chiều rộng khung vẽ (px trong viewBox).
 * @param h Chiều cao khung vẽ.
 */
export function shapePath(shape: BodyShape, w: number, h: number): string {
  // giữ chữ ký cũ: trả về path của thân (dùng khi chỉ cần một mảnh)
  return partPath(shape.parts[0] ?? { name: 'torso', slices: [] }, w, h);
}

/**
 * Vẽ một mảnh rời thành path SVG khép kín.
 *
 * Nửa trái vẽ từ trên xuống, nửa phải vẽ từ dưới lên, nối bằng đường
 * cong mượt để mép không gãy khúc.
 */
export function partPath(part: BodyPart, w: number, h: number): string {
  const { slices } = part;
  if (slices.length < 2) return '';

  // Vai người thật rộng ~25% chiều cao -> nửa vai ≈ 0.125×h.
  // Chia theo maxHalf chuẩn (không phải maxHalf hiện tại) để người béo
  // trông béo thật, thay vì bị thu nhỏ cho vừa khung.
  const REF_HALF = 0.19;
  const k = (h * 0.132) / REF_HALF;
  const cx = w / 2;

  // bulge: bụng phình ra phía trước (bên trái hình), mép trái nới rộng hơn
  const left = slices.map((s) => ({
    x: cx + ((s.cx ?? 0) - s.half * (1 + (s.bulge ?? 0) * 0.30)) * k,
    y: s.y * h,
  }));
  const right = slices.map((s) => ({
    x: cx + ((s.cx ?? 0) + s.half * (1 - (s.bulge ?? 0) * 0.06)) * k,
    y: s.y * h,
  }));

  return smoothClosed([...left, ...[...right].reverse()]);
}

/** Nối các điểm thành đường cong khép kín (Catmull-Rom -> Bezier). */
function smoothClosed(pts: { x: number; y: number }[]): string {
  const n = pts.length;
  if (n < 3) return '';
  const f = (v: number) => Math.round(v * 100) / 100;

  let d = `M${f(pts[0].x)},${f(pts[0].y)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += `C${f(c1x)},${f(c1y)} ${f(c2x)},${f(c2y)} ${f(p2.x)},${f(p2.y)}`;
  }
  return d + 'Z';
}
