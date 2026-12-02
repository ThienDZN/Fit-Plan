/**
 * Skin Nhãn Thần: bảng màu thay cho màu gốc trong MascotForm, kèm một chi
 * tiết trang trí riêng (skin vẽ lại toàn thân nằm ở skinArt.tsx).
 */
/** Hình lòng mắt (đồng tử); mặc định là quả tạ dọc. */
export type PupilShape = 'dumbbell' | 'star4' | 'spiral' | 'flame' | 'flake' | 'bolt' | 'cross';

export type SkinDeco = 'flame' | 'ice' | 'void' | 'cyber' | 'pixel' | 'holo' | 'galaxy' | 'robot' | 'thunder';

export interface SkinPalette {
  /** Lõi mắt: tâm → giữa → rìa. */
  core: [string, string, string];
  /** Viền mi mắt (hạt hạnh nhân). */
  lid: [string, string, string];
  /** Vành quỹ đạo. */
  ring: [string, string, string];
  /** Viền thân, vạch chia, đèn. */
  accent: string;
  /** Hào quang sau lưng. */
  aura: string;
  /** Màu đồng tử khe dọc. */
  slit: string;
  /** Nền thân tròn. */
  body: string;
  deco?: SkinDeco;
  /** Hình lòng mắt riêng của skin; bỏ trống = quả tạ mặc định. */
  pupil?: PupilShape;
}

export const SKIN_PALETTES: Record<string, SkinPalette> = {
  'skin-ember': {
    core: ['#fff6c2', '#ff7a1a', '#3a0700'],
    lid: ['#ff3d00', '#ffd36b', '#ff3d00'],
    ring: ['#ffb03b', '#ffe08a', '#ff4d2e'],
    accent: '#ff8a2b',
    aura: '#ff6a1a',
    slit: '#2a0400',
    body: '#1a0703',
    deco: 'flame',
    pupil: 'flame',
  },
  'skin-frost': {
    core: ['#ffffff', '#7fe9ff', '#0a2a5c'],
    lid: ['#bff6ff', '#ffffff', '#6ec9ff'],
    ring: ['#e6fbff', '#9ee7ff', '#5aa8ff'],
    accent: '#9ef0ff',
    aura: '#7fe9ff',
    slit: '#062046',
    body: '#06142b',
    deco: 'ice',
    pupil: 'flake',
  },
  'skin-void': {
    core: ['#000000', '#2b0057', '#d08bff'],
    lid: ['#ff4fd8', '#8b5cf6', '#22e5ff'],
    ring: ['#ff4fd8', '#8b5cf6', '#22e5ff'],
    accent: '#b04dff',
    aura: '#8b5cf6',
    slit: '#f3e8ff',
    body: '#030008',
    deco: 'void',
    pupil: 'star4',
  },
  'skin-cyber': {
    core: ['#ffffff', '#ff2d55', '#2a0010'],
    lid: ['#ff2d55', '#ffd0dc', '#ff2d55'],
    ring: ['#ff8fa3', '#ff2d55', '#7f1d1d'],
    accent: '#ff2d55',
    aura: '#ff2d55',
    slit: '#12030a',
    body: '#050608',
    deco: 'cyber',
    pupil: 'cross',
  },
  'skin-pixel': {
    core: ['#d9ffcf', '#4ade80', '#14532d'],
    lid: ['#86efac', '#f0fdf4', '#22c55e'],
    ring: ['#a3e635', '#fde68a', '#38bdf8'],
    accent: '#4ade80',
    aura: '#4ade80',
    slit: '#052e16',
    body: '#13210f',
    deco: 'pixel',
  },
  'skin-holo': {
    core: ['#ffffff', '#67e8f9', '#0e7490'],
    lid: ['#a5f3fc', '#ffffff', '#22d3ee'],
    ring: ['#e0faff', '#67e8f9', '#a78bfa'],
    accent: '#67e8f9',
    aura: '#22d3ee',
    slit: '#083344',
    body: '#04161f',
    deco: 'holo',
  },
  'skin-galaxy': {
    core: ['#ffffff', '#a78bfa', '#0b0730'],
    lid: ['#c4b5fd', '#ffffff', '#60a5fa'],
    ring: ['#e0e7ff', '#a78bfa', '#f0abfc'],
    accent: '#a5b4fc',
    aura: '#818cf8',
    slit: '#0b0730',
    body: '#05041a',
    deco: 'galaxy',
    pupil: 'spiral',
  },
  'skin-robot': {
    core: ['#e0f2fe', '#60a5fa', '#0c1a2b'],
    lid: ['#60a5fa', '#e0f2fe', '#2563eb'],
    ring: ['#cbd5e1', '#94a3b8', '#60a5fa'],
    accent: '#60a5fa',
    aura: '#60a5fa',
    slit: '#020617',
    body: '#e5e7eb',
    deco: 'robot',
  },
  'skin-thunder': {
    core: ['#ffffff', '#60a5fa', '#0b1026'],
    lid: ['#facc15', '#fffbe6', '#f59e0b'],
    ring: ['#fde047', '#60a5fa', '#a78bfa'],
    accent: '#facc15',
    aura: '#60a5fa',
    slit: '#0b1026',
    body: '#0b1026',
    deco: 'thunder',
    pupil: 'bolt',
  },
  /** Nhãn Thần Đại Dương: ngoại hình là art SVG riêng theo cấp (public/skin-ocean), bảng màu chỉ dùng cho hiệu ứng tiến hoá. */
  'skin-ocean': {
    core: ['#f0fdff', '#4fd8e0', '#03222b'],
    lid: ['#9ff3f5', '#ffffff', '#7aa8ff'],
    ring: ['#d6f6f8', '#4fd8e0', '#a78bfa'],
    accent: '#4fd8e0',
    aura: '#4fd8e0',
    slit: '#021317',
    body: '#03141a',
  },
};
