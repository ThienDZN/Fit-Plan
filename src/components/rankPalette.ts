export interface RankPalette {
  name: string;
  main: string;
  light: string;
  dark: string;
  core: string;
  coreDark: string;
  glow: string;
  /** Màu hào quang phụ (vệt màu lệch phía sau huy hiệu). */
  aura: string;
}

/** Bảng màu 8 rank đại dương vũ trụ (Plankton → Leviathan). */
export const RANK_PALETTES: RankPalette[] = [
  { name: 'Plankton', main: '#3ee8a8', light: '#c8ffe9', dark: '#0f5a46', core: '#e8fff6', coreDark: '#06281f', glow: '#3ee8a8', aura: '#7c5cff' },
  { name: 'Jellyfish', main: '#a78bfa', light: '#e4dbff', dark: '#3b2a8a', core: '#f3eeff', coreDark: '#1c1250', glow: '#a78bfa', aura: '#4fd8e0' },
  { name: 'Silverfin', main: '#ff9a3c', light: '#ffd9b0', dark: '#7a3a0a', core: '#fff0e0', coreDark: '#3d1a05', glow: '#ff8a2b', aura: '#a855f7' },
  { name: 'Turtle', main: '#ffc93d', light: '#fff1b8', dark: '#8a5a00', core: '#fffbe6', coreDark: '#4d3000', glow: '#ffc93d', aura: '#ff6a3d' },
  { name: 'Manta', main: '#4fc3ff', light: '#d6f1ff', dark: '#0f4c7a', core: '#f0fbff', coreDark: '#062a45', glow: '#4fc3ff', aura: '#4fd8e0' },
  { name: 'Shark', main: '#ff4d6d', light: '#ffc2cc', dark: '#7a0f25', core: '#fff0f2', coreDark: '#3d0412', glow: '#ff4d6d', aura: '#a855f7' },
  { name: 'Sea Dragon', main: '#8b7bff', light: '#ddd6ff', dark: '#2e2380', core: '#f1eeff', coreDark: '#150f45', glow: '#7c6cff', aura: '#4fc3ff' },
  { name: 'Leviathan', main: '#4fd8e0', light: '#d6f6f8', dark: '#0f4c5c', core: '#e6fbff', coreDark: '#021317', glow: '#4fd8e0', aura: '#3d6bff' },
];
