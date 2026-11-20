/*
 * Icon thể loại bài tập: vẽ bằng SVG để nét đều nhau và ăn theo màu chữ,
 * thay cho emoji vốn lệch cỡ và không đổi màu được.
 */
export type IconKey =
  | 'rest'
  | 'chest'
  | 'back'
  | 'leg'
  | 'abs'
  | 'run'
  | 'bike'
  | 'rope'
  | 'badminton'
  | 'swim'
  | 'walk'
  | 'steps'
  | 'cooldown'
  | 'hiit'
  | 'moon'
  | 'shoulder'
  | 'biceps'
  | 'triceps';

const P: Record<IconKey, string> = {
  // Tạ đòn: thanh ngang + hai chồng tạ hai đầu
  chest: 'M3 12h18M6 8v8M8.5 9.5v5M15.5 9.5v5M18 8v8',
  // Lưng: thanh đòn kéo cao, tay nắm rộng
  back: 'M3 11h18M7 11V7M17 11V7M7 7h10M12 13v5M9 21h6',
  // Chân: hai ống chân + bàn chân
  leg: 'M9 3v9l-2 7M15 3v9l2 7M6 21h4M14 21h4M9 12h6',
  // Bụng: người gập bụng
  abs: 'M4 16h4l3-6 3 6h6M9 10l3-3 3 3M12 7V4',
  // Chạy: người chạy
  run: 'M13 4a1.6 1.6 0 1 0 0-.01M11 8l-3 2 1 4-3 4M11 8l4 1 2 3M12 14l3 5M14 9l3-1',
  // Xe đạp: hai bánh + khung
  bike: 'M6.5 18a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM17.5 18a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6.5 15l4-6h4l3 6M10.5 9l-1-3h4',
  // Nhảy dây: dây vòng cung + hai tay cầm
  rope: 'M6 9a6 6 0 0 1 12 0v4a6 6 0 0 1-12 0ZM6 9v6M18 9v6M5 15h3M16 15h3',
  // Cầu lông: vợt + quả cầu
  badminton: 'M14 4l6 6-7 4-3-3 4-7ZM10 11l-6 6 3 3 6-6M17 13l3 3',
  // Bơi: sóng nước + đầu người
  swim: 'M3 17c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 21c2-2 4-2 6 0s4 2 6 0 4-2 6 0M8 10l4-2 4 2M14 8l3-3',
  // Đi bộ: người bước
  walk: 'M13 4a1.5 1.5 0 1 0 0-.01M12 8l-2 4 2 3v6M10 12l-3 2M12 15l-3 6M12 8l3 2 1 3',
  // 6000 bước: dấu chân liên tiếp (bàn chân trái + phải)
  steps:
    'M7.5 4.5c1.2 0 2 1.1 2 2.6 0 1.6-.9 2.4-2 2.4s-2-.9-2-2.4c0-1.5.8-2.6 2-2.6M5 12h5M16.5 10c1.2 0 2 1.1 2 2.6 0 1.6-.9 2.4-2 2.4s-2-.9-2-2.4c0-1.5.8-2.6 2-2.6M14 17.5h5',
  // Đi bộ thư giãn sau tập: người đi + hơi nóng toả ra
  cooldown:
    'M13 5a1.4 1.4 0 1 0 0-.01M12 9l-2 4 2 3v5M10 13l-3 2M12 16l-3 5M12 9l3 2 1 3M5 4v3M3 9h3M19 13c1.2 1.2 1.2 2.8 0 4',
  // HIIT: tia lửa + nhịp tim
  hiit: 'M13 3l-1 5h4l-6 8 1-5H7l6-8Z',
  // Nghỉ ngơi / đi ngủ: mặt trăng
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z',
  // Vai: đẩy tạ đơn qua đầu (hai tay giơ cao)
  shoulder: 'M12 6a1.5 1.5 0 1 0 0-.01M8 21v-6l4-3 4 3v6M8 15l-3-5V5M16 15l3-5V5M3.5 5h3M17.5 5h3',
  // Tay trước: cánh tay co, bắp tay nổi
  biceps: 'M4 19h7l3-3c2-2 5-2 6-5 .6-1.8-.6-3-2-3-1.6 0-2.4 1.4-3 3l-1 2M4 19v-5l4-4 3 2M14 6l-1-2',
  // Tay sau: tạ đơn sau gáy, khuỷu chỉ lên trời
  triceps: 'M12 21v-8M12 13l-3-2V5M9 5l3-2M12 13l3-2M15 11l3-6M16.5 4h3M10 21h4',
  // Nghỉ ngơi trên giường
  rest: 'M4 18v-7M4 14h16v4M20 18v-4M8 11h4a2 2 0 0 1 2 2H8ZM16 13h4',
};

interface Props {
  icon: IconKey;
  size?: number;
  className?: string;
}

export default function ActivityIcon({ icon, size = 22, className }: Props) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={P[icon]} />
    </svg>
  );
}
