import { smmPct } from './bodyCheck';
import type { BodyCheck, BodyPartKey, Gender } from './types';

/**
 * Chấm từng phần cơ thể để TÔ MÀU hình dáng người ở mục Thống kê:
 *   good (xanh như thường) → watch (vàng, cần chú ý) → warn (cam, nên cải thiện) → urgent (đỏ, giảm mỡ gấp).
 *
 * Dữ liệu:
 *  - Có phiếu InBody phân tích theo từng phần (seg: % so với chuẩn) thì chấm trực tiếp từng phần.
 *  - Không có thì suy từ chỉ số chung: % mỡ (hoặc BMI) quyết định phần THÂN (mỡ bụng là chỗ dồn nhiều
 *    nhất), tay và chân nhẹ hơn một bậc; khối cơ thấp ảnh hưởng tay và chân.
 *  Mức tệ nhất trong các căn cứ là mức của phần đó.
 */

export type Level = 'good' | 'watch' | 'warn' | 'urgent';

export interface PartGrade {
  level: Level;
  /** Mã lý do để hiển thị (STR.shape.reason[...]). */
  reason: 'fat' | 'muscle' | 'both' | null;
}

export type PartName = 'torso' | 'armL' | 'armR' | 'legL' | 'legR';

const ORDER: Level[] = ['good', 'watch', 'warn', 'urgent'];
/** Độ nghiêm trọng: 0 = ổn … 3 = giảm mỡ gấp (để sắp xếp). */
export const severity = (l: Level): number => ORDER.indexOf(l);
const worst = (a: Level, b: Level): Level => (ORDER.indexOf(a) >= ORDER.indexOf(b) ? a : b);
/** Hạ mức đi một bậc (tay/chân ít nghiêm trọng hơn thân khi chỉ có số liệu chung). */
const easier = (l: Level): Level => ORDER[Math.max(0, ORDER.indexOf(l) - 1)];

/** Mức mỡ toàn thân theo % mỡ (nữ cao hơn nam ~8 điểm); không có % mỡ thì theo BMI. */
export function fatLevel(check: BodyCheck, gender: Gender = 'male'): Level {
  if (check.fatPct > 0) {
    const off = gender === 'female' ? 8 : 0;
    if (check.fatPct <= 20 + off) return 'good';
    if (check.fatPct <= 25 + off) return 'watch';
    if (check.fatPct <= 30 + off) return 'warn';
    return 'urgent';
  }
  if (check.bmi > 0) {
    if (check.bmi < 25) return 'good';
    if (check.bmi < 27.5) return 'watch';
    if (check.bmi < 30) return 'warn';
    return 'urgent';
  }
  return 'good';
}

/** Mức cơ: khối cơ xương (% cân nặng) thấp thì tay/chân cần tập. Không có số liệu thì coi như ổn. */
export function muscleLevel(check: BodyCheck, gender: Gender = 'male'): Level {
  if (!(check.smm > 0) || !(check.kg > 0)) return 'good';
  const pct = smmPct(check);
  const ok = gender === 'female' ? 32 : 40;
  const low = gender === 'female' ? 28 : 36;
  if (pct >= ok) return 'good';
  if (pct >= low) return 'watch';
  return 'warn';
}

/** % mỡ của một phần so với chuẩn (100 = chuẩn). */
export function segFatLevel(pct: number): Level {
  if (pct <= 110) return 'good';
  if (pct <= 130) return 'watch';
  if (pct <= 160) return 'warn';
  return 'urgent';
}

/** % cơ nạc của một phần so với chuẩn (100 = chuẩn): thấp là thiếu cơ. */
export function segLeanLevel(pct: number): Level {
  if (pct >= 95) return 'good';
  if (pct >= 88) return 'watch';
  return 'warn';
}

const PART_KEY: Record<PartName, BodyPartKey> = { torso: 'trunk', armL: 'armL', armR: 'armR', legL: 'legL', legR: 'legR' };

export function gradeParts(check: BodyCheck, gender: Gender = 'male'): Record<PartName, PartGrade> {
  const overallFat = fatLevel(check, gender);
  const lean = muscleLevel(check, gender);
  const out = {} as Record<PartName, PartGrade>;
  for (const name of Object.keys(PART_KEY) as PartName[]) {
    const seg = check.seg?.[PART_KEY[name]];
    // Mỡ: số riêng của phần đó nếu có; không có thì mức chung (tay/chân nhẹ hơn thân một bậc).
    const fat = seg?.fat != null ? segFatLevel(seg.fat) : name === 'torso' ? overallFat : easier(overallFat);
    // Cơ: chỉ tay/chân (thân có cơ lớn, không chấm theo số chung).
    const muscle: Level = seg?.lean != null ? segLeanLevel(seg.lean) : name === 'torso' ? 'good' : lean;
    const level = worst(fat, muscle);
    const fatBad = fat !== 'good';
    const muscleBad = muscle !== 'good';
    out[name] = { level, reason: fatBad && muscleBad ? 'both' : fatBad ? 'fat' : muscleBad ? 'muscle' : null };
  }
  return out;
}

/** Màu tô cho từng mức (good = giữ màu xanh mặc định của hình). */
export const LEVEL_COLOR: Record<Exclude<Level, 'good'>, string> = {
  watch: '#f5c542',
  warn: '#ff8a3d',
  urgent: '#ff4d5a',
};
