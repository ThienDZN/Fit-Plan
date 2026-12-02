/**
 * Lộ trình nâng cấp ngoại hình theo cấp tiến hóa, RIÊNG cho từng skin.
 * Mỗi skin có 7 bước (Lv2 → Lv8); bước i bật khi stage >= i + 1 và
 * cộng dồn. `label` hiện trong trình xem 360° ("Hiệu ứng mới").
 */
export type RimStyle = 'dashed' | 'double' | 'notch' | 'pixel' | 'hex' | 'crystal' | 'horizon';
export type OrbShape = 'dot' | 'block' | 'flame' | 'star' | 'coin' | 'flake' | 'talisman' | 'drone' | 'jet' | 'cube';
export type SparkShape = 'star4' | 'square' | 'plus';
export type RayStyle = 'thin' | 'wide' | 'sun' | 'stepped';

export type LevelFxSpec =
  | { kind: 'rim'; style: RimStyle; color: string }
  | { kind: 'orbiters'; shape: OrbShape; count: number; color: string; radius?: number }
  | { kind: 'ripple'; color: string; inward?: boolean }
  | { kind: 'sparkles'; shape: SparkShape; color: string }
  | { kind: 'minieyes'; color: string }
  | { kind: 'rays'; style: RayStyle; color: string }
  | { kind: 'halo'; color: string; style?: 'ring' | 'crown' | 'pixel' | 'half' }
  | { kind: 'particles'; dir: 'up' | 'in'; color: string; square?: boolean }
  | { kind: 'arcs'; color: string }
  | { kind: 'scan'; color: string; wide?: boolean }
  | { kind: 'circuit'; color: string }
  | { kind: 'icicles' }
  | { kind: 'bigflake' }
  | { kind: 'gear'; big?: boolean }
  | { kind: 'wings'; color: string; style?: 'feather' | 'demon' }
  | { kind: 'greatsword' }
  | { kind: 'serpent' }
  | { kind: 'stormcloud' }
  | { kind: 'strike'; x: number; delay: number }
  | { kind: 'laurel'; color: string }
  | { kind: 'lens'; color: string }
  | { kind: 'comet' }
  | { kind: 'coderain' }
  | { kind: 'jets' }
  | { kind: 'hp' }
  | { kind: 'pixelboom'; big?: boolean }
  | { kind: 'qblock' }
  | { kind: 'oneup' }
  | { kind: 'ribbons' }
  | { kind: 'taiji' }
  | { kind: 'searchlights' }
  | { kind: 'medals' }
  | { kind: 'datarings' }
  | { kind: 'holopanels' }
  | { kind: 'vscan' }
  | { kind: 'shell' }
  | { kind: 'thrusters' }
  | { kind: 'shield' }
  | { kind: 'sabers' }
  | { kind: 'hudglow' }
  /** Tăng số vật thể sẵn có của skin (phi kiếm, hành tinh, terminal, vật chất bị hút). */
  | { kind: 'more' };

export interface LevelStep {
  label: string;
  fx: LevelFxSpec[];
}

const GOLD = '#ffd36b';

export const LEVEL_STEPS: Record<string, LevelStep[]> = {
  default: [
    { label: 'Viền chấm năng lượng quanh thân.', fx: [{ kind: 'rim', style: 'dashed', color: '#7cf7ff' }] },
    { label: 'Hạt năng lượng bay vòng quanh.', fx: [{ kind: 'orbiters', shape: 'dot', count: 3, color: '#7cf7ff' }] },
    { label: 'Sóng năng lượng gợn ra theo nhịp.', fx: [{ kind: 'ripple', color: '#c4b5fd' }] },
    { label: 'Sao lấp lánh quanh thân.', fx: [{ kind: 'sparkles', shape: 'star4', color: '#ffffff' }] },
    { label: 'Hai con mắt nhỏ lơ lửng, biết chớp.', fx: [{ kind: 'minieyes', color: '#ff4fd8' }] },
    { label: 'Tia sáng mảnh xoay sau lưng.', fx: [{ kind: 'rays', style: 'thin', color: '#c4b5fd' }] },
    { label: 'Vầng hào quang vàng, bụi vàng bay lên.', fx: [{ kind: 'halo', color: GOLD }, { kind: 'particles', dir: 'up', color: GOLD }] },
  ],
  'skin-ember': [
    { label: 'Viền nham thạch khía răng cưa.', fx: [{ kind: 'rim', style: 'notch', color: '#ff8a2b' }] },
    { label: 'Cung lửa phun trào trên viền.', fx: [{ kind: 'arcs', color: '#ffb03b' }] },
    { label: 'Ba quả cầu lửa bay quanh.', fx: [{ kind: 'orbiters', shape: 'flame', count: 3, color: '#ff7a1a' }] },
    { label: 'Sóng nhiệt toả ra.', fx: [{ kind: 'ripple', color: '#ff6a1a' }] },
    { label: 'Nhật hoa toả tia mặt trời.', fx: [{ kind: 'rays', style: 'sun', color: '#ff9a3c' }] },
    { label: 'Hỏa long cuộn quanh thân.', fx: [{ kind: 'serpent' }] },
    { label: 'Vương miện lửa trên đỉnh.', fx: [{ kind: 'halo', color: '#ff9a3c', style: 'crown' }] },
  ],
  'skin-frost': [
    { label: 'Viền tinh thể băng.', fx: [{ kind: 'rim', style: 'crystal', color: '#bff6ff' }] },
    { label: 'Bông tuyết xoay quanh.', fx: [{ kind: 'orbiters', shape: 'flake', count: 3, color: '#e6fbff' }] },
    { label: 'Bông tuyết khổng lồ quay sau lưng.', fx: [{ kind: 'bigflake' }] },
    { label: 'Băng lấp lánh.', fx: [{ kind: 'sparkles', shape: 'star4', color: '#e6fbff' }] },
    { label: 'Nhũ băng rủ xuống.', fx: [{ kind: 'icicles' }] },
    { label: 'Sóng băng giá lan ra.', fx: [{ kind: 'ripple', color: '#9ee7ff' }] },
    { label: 'Vương miện băng.', fx: [{ kind: 'halo', color: '#bff6ff', style: 'crown' }] },
  ],
  'skin-void': [
    { label: 'Thêm vật chất bị hút vào lỗ đen.', fx: [{ kind: 'more' }] },
    { label: 'Vòng hấp dẫn xoay nghiêng.', fx: [{ kind: 'lens', color: '#8b5cf6' }] },
    { label: 'Tia phản lực bắn lên và xuống.', fx: [{ kind: 'jets' }] },
    { label: 'Cánh lửa bóng tối một bên, viền tím chập chờn.', fx: [{ kind: 'wings', color: '#0a0a0a', style: 'demon' }] },
    { label: 'Lỗ đen hút mạnh hơn nữa.', fx: [{ kind: 'more' }, { kind: 'particles', dir: 'in', color: '#e9d5ff' }] },
    { label: 'Đại kiếm hư không đứng bên cạnh.', fx: [{ kind: 'greatsword' }] },
    { label: 'Sóng co rút vào tâm + vương miện ánh sáng.', fx: [{ kind: 'ripple', color: '#d08bff', inward: true }, { kind: 'halo', color: '#c026d3' }] },
  ],
  'skin-cyber': [
    { label: 'Viền neon đỏ mảnh; mưa code rõ hơn.', fx: [{ kind: 'rim', style: 'dashed', color: '#ff2d55' }] },
    { label: 'Thêm màn hình hack phụ: exploit xong nổ nhiễu rồi nhảy chỗ.', fx: [{ kind: 'more' }] },
    { label: 'Mưa code dày gấp đôi.', fx: [] },
    { label: 'Sóng EMP toả ra.', fx: [{ kind: 'ripple', color: '#ff2d55' }] },
    { label: 'Thêm màn hình hack phụ thứ hai (cùng nhịp, vị trí ngẫu nhiên).', fx: [{ kind: 'more' }] },
    { label: 'Gói dữ liệu bay quanh.', fx: [{ kind: 'orbiters', shape: 'block', count: 3, color: '#ff2d55', radius: 66 }] },
    { label: 'Màn hình chính viền neon phát sáng, khung ngắm 4 góc.', fx: [{ kind: 'hudglow' }] },
  ],
  'skin-pixel': [
    { label: 'Viền khối pixel.', fx: [{ kind: 'rim', style: 'pixel', color: '#4ade80' }] },
    { label: 'Thanh máu ♥♥♥ dưới chân.', fx: [{ kind: 'hp' }] },
    { label: 'Vụ nổ pixel định kỳ.', fx: [{ kind: 'pixelboom' }] },
    { label: 'Khối "?" tung đồng xu.', fx: [{ kind: 'qblock' }] },
    { label: '+1UP bay lên.', fx: [{ kind: 'oneup' }] },
    { label: 'Tia sáng 8-bit bậc thang.', fx: [{ kind: 'rays', style: 'stepped', color: '#a3e635' }] },
    { label: 'Vương miện pixel + vụ nổ lớn.', fx: [{ kind: 'halo', color: '#fde68a', style: 'pixel' }, { kind: 'pixelboom', big: true }] },
  ],
  'skin-holo': [
    { label: 'Vòng dữ liệu nghiêng xoay quanh.', fx: [{ kind: 'datarings' }] },
    { label: 'Bảng hologram hai bên.', fx: [{ kind: 'holopanels' }] },
    { label: 'Tia quét dọc thân.', fx: [{ kind: 'vscan' }] },
    { label: 'Dữ liệu bay lên trong chùm sáng.', fx: [{ kind: 'particles', dir: 'up', color: '#a5f3fc', square: true }] },
    { label: 'Thêm vỏ lưới ngoài.', fx: [{ kind: 'shell' }] },
    { label: 'Khối hologram bay quanh.', fx: [{ kind: 'orbiters', shape: 'cube', count: 4, color: '#67e8f9' }] },
    { label: 'Nửa vương miện ánh sáng đội lệch một bên.', fx: [{ kind: 'halo', color: '#5eead4', style: 'half' }] },
  ],
  'skin-robot': [
    { label: 'Bánh răng quay sau lưng.', fx: [{ kind: 'gear' }] },
    { label: 'Động cơ phản lực phụt lửa dưới chân.', fx: [{ kind: 'thrusters' }] },
    { label: 'Radar quét.', fx: [{ kind: 'scan', color: '#60a5fa' }] },
    { label: 'Drone hộ tống bay quanh.', fx: [{ kind: 'orbiters', shape: 'drone', count: 3, color: '#60a5fa' }] },
    { label: 'Khiên năng lượng lục giác.', fx: [{ kind: 'shield' }] },
    { label: 'Kiếm ánh sáng bắt chéo sau lưng.', fx: [{ kind: 'sabers' }] },
    { label: 'Lõi phản ứng tối thượng.', fx: [{ kind: 'halo', color: '#60a5fa' }, { kind: 'particles', dir: 'up', color: '#e0f2fe' }] },
  ],
  'skin-galaxy': [
    { label: 'Thêm Sao Hỏa.', fx: [{ kind: 'more' }] },
    { label: 'Sao trời lấp lánh.', fx: [{ kind: 'sparkles', shape: 'star4', color: '#ffffff' }] },
    { label: 'Thêm Sao Thổ có vành.', fx: [{ kind: 'more' }] },
    { label: 'Sao chổi bay ngang.', fx: [{ kind: 'comet' }] },
    { label: 'Thêm Sao Mộc và Sao Hải Vương.', fx: [{ kind: 'more' }] },
    { label: 'Tia tinh vân xoay.', fx: [{ kind: 'rays', style: 'thin', color: '#a78bfa' }] },
    { label: 'Vành thiên hà tối thượng.', fx: [{ kind: 'halo', color: '#c4b5fd' }, { kind: 'ripple', color: '#818cf8' }] },
  ],
  // Nhãn Thần Đại Dương: ngoại hình tiến hoá nằm sẵn trong art từng cấp, nên không chồng thêm hiệu ứng.
  'skin-ocean': [
    { label: 'Bọt nước kép, cá nhỏ kéo đến.', fx: [] },
    { label: 'Vành đai đầu tiên.', fx: [] },
    { label: 'Hai mặt trăng bọt nước hộ vệ.', fx: [] },
    { label: 'Dòng hải lưu cuộn quanh, đàn cá.', fx: [] },
    { label: 'Thiên hà thức tỉnh trong lòng cầu.', fx: [] },
    { label: 'Vỏ cầu kép, cá đuối thần.', fx: [] },
    { label: 'Hào quang tinh tú, cá voi hộ mệnh.', fx: [] },
  ],
  'skin-thunder': [
    { label: 'Thêm trống sấm thứ ba trên vòng.', fx: [{ kind: 'more' }] },
    { label: 'Sét nối giữa các trống.', fx: [] },
    { label: 'Thêm trống sấm thứ tư.', fx: [{ kind: 'more' }] },
    { label: 'Gậy vàng chéo sau lưng, điện chạy dọc.', fx: [] },
    { label: 'Sét đánh xuống định kỳ.', fx: [{ kind: 'strike', x: 30, delay: 0 }] },
    { label: 'Thêm trống thứ năm + sóng điện từ.', fx: [{ kind: 'more' }, { kind: 'ripple', color: '#fde047' }] },
    { label: 'Cột sét khổng lồ sau lưng.', fx: [{ kind: 'strike', x: 82, delay: 1.3 }] },
  ],
};

export function levelSteps(skin: string | undefined): LevelStep[] {
  return LEVEL_STEPS[skin ?? 'default'] ?? LEVEL_STEPS.default;
}

/** Các hiệu ứng đang bật ở cấp `stage` (0 = Lv1). */
export function activeFx(skin: string | undefined, stage: number): LevelFxSpec[] {
  return levelSteps(skin)
    .slice(0, Math.max(0, stage))
    .flatMap((s) => s.fx);
}

/** Số vật thể quỹ đạo (phi kiếm / hành tinh) ở cấp `stage`. */
export function orbitCount(skin: string | undefined, stage: number): number {
  const more = activeFx(skin, stage).filter((f) => f.kind === 'more').length;
  if (skin === 'skin-galaxy') return [2, 3, 4, 6][Math.min(3, more)];
  return 2 + more;
}

/** Skin được vẽ lại toàn bộ thân (skinArt.tsx), không dùng thân tròn + vạch mặc định. */
export const ART_SKINS = new Set(['holo', 'robot']);

/** Skin vẽ bằng ảnh SVG riêng theo cấp (public/skin-ocean/lvN.svg), MascotForm không tự vẽ. */
export const OCEAN_SKIN = 'skin-ocean';

/** Số bước "more" đã mở ở cấp `stage`. */
export function moreCount(skin: string | undefined, stage: number): number {
  return activeFx(skin, stage).filter((f) => f.kind === 'more').length;
}
