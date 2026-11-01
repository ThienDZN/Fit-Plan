export interface RankPalette {
  name: string;
  main: string;
  light: string;
  dark: string;
  core: string;
  coreDark: string;
  glow: string;
}

export const RANK_PALETTES: RankPalette[] = [
  { name: 'Đồng', main: '#b87333', light: '#f0bd84', dark: '#5c3312', core: '#ffb36b', coreDark: '#3d1f08', glow: '#c97b3a' },
  { name: 'Bạc', main: '#aab4c3', light: '#f7fafd', dark: '#4f5766', core: '#cdeaff', coreDark: '#2b333f', glow: '#cfd8e6' },
  { name: 'Vàng', main: '#f5a623', light: '#ffe89b', dark: '#8a5200', core: '#fff3b0', coreDark: '#4d2c00', glow: '#ffc93c' },
  { name: 'Bạch Kim', main: '#2fb5b0', light: '#bdfff7', dark: '#0f4d55', core: '#7ff5e8', coreDark: '#06303a', glow: '#4ff0dc' },
  { name: 'Kim Cương', main: '#3d8bff', light: '#d3ecff', dark: '#12307f', core: '#22e5ff', coreDark: '#081f52', glow: '#4fb8ff' },
  { name: 'Tinh Anh', main: '#8b5cf6', light: '#ddcfff', dark: '#31157a', core: '#7dff4f', coreDark: '#1d0b42', glow: '#a77bff' },
  { name: 'Cao Thủ', main: '#ff3d5a', light: '#ffb3bf', dark: '#750c22', core: '#ffb020', coreDark: '#3d0413', glow: '#ff4d6d' },
  { name: 'Chiến Tướng', main: '#ffb020', light: '#fff1b8', dark: '#5c22c4', core: '#22e5ff', coreDark: '#20094f', glow: '#ff7a1a' },
];
