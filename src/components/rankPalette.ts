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
  { name: 'Đồng', main: '#b87333', light: '#e2a86f', dark: '#7a4a1f', core: '#8f5a2a', coreDark: '#5d3415', glow: '#b87333' },
  { name: 'Bạc', main: '#c0c7d1', light: '#eef2f7', dark: '#7c8594', core: '#9aa4b2', coreDark: '#5d6672', glow: '#c0c7d1' },
  { name: 'Vàng', main: '#f5a623', light: '#ffd166', dark: '#b97700', core: '#ffd166', coreDark: '#a86400', glow: '#ffd166' },
  { name: 'Bạch Kim', main: '#3aa0c8', light: '#7ff5e8', dark: '#1f5f7a', core: '#7ff5e8', coreDark: '#1f7f96', glow: '#7ff5e8' },
  { name: 'Kim Cương', main: '#7dff4f', light: '#d0ffb0', dark: '#3f8a28', core: '#22e5ff', coreDark: '#0e6f8f', glow: '#7dff4f' },
  { name: 'Tinh Anh', main: '#8b5cf6', light: '#c4b5fd', dark: '#4c2a9e', core: '#7dff4f', coreDark: '#3f8a28', glow: '#8b5cf6' },
  { name: 'Cao Thủ', main: '#ff7a1a', light: '#ffb066', dark: '#b34d00', core: '#22e5ff', coreDark: '#0e6f8f', glow: '#ff7a1a' },
  { name: 'Chiến Tướng', main: '#ff7a1a', light: '#ffd166', dark: '#8b5cf6', core: '#22e5ff', coreDark: '#6c2bd9', glow: '#ff7a1a' },
];
