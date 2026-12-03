import type { IconKey } from './components/ActivityIcon';

/** Phiên bản app, hiện ở cuối trang Cài đặt. */
export const APP_VERSION = '4.7.1';

export const DEFAULTS = {
  base: 2130,
  def: 450,
  goal: 70,
  pw: 78, // cân nặng hiện tại (kg) khi chưa ghi tuần nào
  sug: 40,
  protMin: 150,
  stepGoal: 6000,
  /** kcal đốt thêm cho mỗi bước trên mỗi kg cân nặng (≈ 210 kcal cho 6000 bước ở 78 kg). */
  kcalPerStepKg: 0.00045,
  eatUp: 200,
  eatDown: 400,
  kcalPerKg: 7700,
  alarm: '22:20',
} as const;

export interface Activity {
  id: number;
  name: string;
  met: number; // MET ròng (đã trừ 1)
  icon: IconKey; // khoá icon SVG, xem components/ActivityIcon.tsx
  /** Ẩn khỏi bánh lăn chọn bài tập; vẫn giữ để đọc dữ liệu cũ. */
  hidden?: boolean;
}

export const ACTIVITIES: Activity[] = [
  { id: 0, name: 'Nghỉ ngơi', met: 0, icon: 'rest' },
  { id: 1, name: 'Ngực', met: 4.5, icon: 'chest' },
  { id: 2, name: 'Lưng', met: 4.5, icon: 'back' },
  { id: 3, name: 'Chân', met: 5, icon: 'leg' },
  { id: 4, name: 'Bụng', met: 3.5, icon: 'abs' },
  { id: 5, name: 'Chạy bộ', met: 8.8, icon: 'run' },
  { id: 6, name: 'Đạp xe', met: 6.5, icon: 'bike' },
  { id: 7, name: 'Nhảy dây', met: 10, icon: 'rope' },
  { id: 8, name: 'Cầu lông', met: 5, icon: 'badminton' },
  { id: 9, name: 'Bơi', met: 6, icon: 'swim' },
  { id: 10, name: 'Đi bộ', met: 3.3, icon: 'walk' },
  { id: 11, name: 'HIIT', met: 8, icon: 'hiit' },
  // Đi bộ nhẹ nhàng: MET ròng thấp vì gần như chỉ hơn mức nghỉ một chút.
  // Đã chuyển sang ô "Bước chân" trong Nhiệm vụ hệ thống; giữ lại cho các ngày cũ đã chọn.
  { id: 12, name: 'Đi bộ 6000 bước', met: 2.8, icon: 'steps', hidden: true },
  { id: 13, name: 'Đi bộ 10 phút sau tập', met: 2.5, icon: 'cooldown' },
  // Bản 4.5: buổi upper riêng cho tay và vai (MET ròng theo bảng Compendium, tạ vừa sức).
  { id: 14, name: 'Vai', met: 4, icon: 'shoulder' },
  { id: 15, name: 'Tay trước', met: 3.5, icon: 'biceps' },
  { id: 16, name: 'Tay sau', met: 3.5, icon: 'triceps' },
];

/** Thứ tự hiện trên bánh lăn: các nhóm cơ đứng cạnh nhau, rồi tới cardio. */
export const ACTIVITY_ORDER = [0, 1, 2, 14, 15, 16, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 12];

export interface IntensityOption {
  lv: 0 | 1 | 2;
  name: string;
  factor: number;
}

export const INTENSITIES: IntensityOption[] = [
  { lv: 2, name: 'Tăng cường độ', factor: 1.2 },
  { lv: 1, name: 'Giữ nguyên', factor: 1.0 },
  { lv: 0, name: 'Giảm cường độ', factor: 0.8 },
];

export const DURATION_MIN = 10;
export const DURATION_MAX = 150;
export const DURATION_STEP = 5;

export function activityById(id: number): Activity | undefined {
  return ACTIVITIES.find((a) => a.id === id);
}

export function intensityByLv(lv: number): IntensityOption | undefined {
  return INTENSITIES.find((i) => i.lv === lv);
}
