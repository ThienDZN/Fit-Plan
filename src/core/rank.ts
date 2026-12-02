export interface Rank {
  key: string;
  /** Tên rank (tiếng Anh, chủ đề sinh vật đại dương vũ trụ). */
  name: string;
  /** Danh hiệu phụ hiển thị cạnh tên. */
  title: string;
  icon: string;
  minKcal: number;
}

// key giữ nguyên như bản cũ (đồng → chiến tướng) để dữ liệu đã lưu không bị lệch.
export const RANKS: Rank[] = [
  { key: 'dong', name: 'Plankton', title: 'Starlit Plankton', icon: '✨', minKcal: 0 },
  { key: 'bac', name: 'Jellyfish', title: 'Nebula Jellyfish', icon: '🪼', minKcal: 5000 },
  { key: 'vang', name: 'Silverfin', title: 'Galactic Silverfish', icon: '🐟', minKcal: 13000 },
  { key: 'bachkim', name: 'Turtle', title: 'Constellation Turtle', icon: '🐢', minKcal: 26000 },
  { key: 'kimcuong', name: 'Manta', title: 'Stellar Manta Ray', icon: '🌌', minKcal: 45000 },
  { key: 'tinhanh', name: 'Shark', title: 'Starstorm Shark', icon: '🦈', minKcal: 70000 },
  { key: 'caothu', name: 'Sea Dragon', title: 'Abyssal Sea Dragon', icon: '🐉', minKcal: 100000 },
  { key: 'chientuong', name: 'Leviathan', title: 'Cosmic Whale', icon: '🐋', minKcal: 140000 },
];

export interface RankState {
  current: Rank;
  next: Rank | null;
  progress: number; // 0..1 tiến độ đến rank kế
}

export function rankFor(totalKcal: number): RankState {
  let current = RANKS[0];
  for (const r of RANKS) {
    if (totalKcal >= r.minKcal) current = r;
  }
  const idx = RANKS.indexOf(current);
  const next = RANKS[idx + 1] ?? null;
  const progress = next ? (totalKcal - current.minKcal) / (next.minKcal - current.minKcal) : 1;
  return { current, next, progress };
}
