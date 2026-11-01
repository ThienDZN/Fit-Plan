/**
 * Nhiệt lượng sinh ra khi đốt 1 g mỗi chất (hệ số Atwater).
 * Đây là con số chuẩn dùng để tính calo từ khối lượng chất dinh dưỡng.
 */
export interface MacroRow {
  key: 'prot' | 'carb' | 'fat' | 'sugar' | 'fiber' | 'alcohol';
  /** kcal sinh ra khi đốt 1 g. */
  kcalPerG: number;
}

export const MACRO_ROWS: MacroRow[] = [
  { key: 'prot', kcalPerG: 4 },
  { key: 'carb', kcalPerG: 4 },
  { key: 'fat', kcalPerG: 9 },
  { key: 'sugar', kcalPerG: 4 },
  { key: 'fiber', kcalPerG: 2 },
  { key: 'alcohol', kcalPerG: 7 },
];

/** Quy đổi ngược: cần bao nhiêu gam để có 100 kcal. */
export function gramsPer100Kcal(kcalPerG: number): number {
  if (kcalPerG <= 0) return 0;
  return Math.round((100 / kcalPerG) * 10) / 10;
}

/**
 * Tính calo của một khối lượng chất, và ngược lại.
 * `grams` = 0 thì trả 0.
 */
export function kcalFromGrams(grams: number, kcalPerG: number): number {
  if (!Number.isFinite(grams) || grams <= 0) return 0;
  return Math.round(grams * kcalPerG);
}

export function gramsFromKcal(kcal: number, kcalPerG: number): number {
  if (!Number.isFinite(kcal) || kcal <= 0 || kcalPerG <= 0) return 0;
  return Math.round((kcal / kcalPerG) * 10) / 10;
}

export interface MacroSplit {
  prot: number;
  carb: number;
  fat: number;
}

/**
 * Chia calo mục tiêu thành 3 chất theo tỉ lệ phần trăm.
 * Trả về số gam mỗi chất (đã làm tròn).
 */
export function splitKcal(targetKcal: number, split: MacroSplit): MacroSplit {
  return {
    prot: gramsFromKcal(targetKcal * (split.prot / 100), 4),
    carb: gramsFromKcal(targetKcal * (split.carb / 100), 4),
    fat: gramsFromKcal(targetKcal * (split.fat / 100), 9),
  };
}
