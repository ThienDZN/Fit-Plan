/**
 * Icon thanh tab — SVG tự vẽ, nét mảnh 24×24, dùng currentColor
 * nên tự đổi màu theo trạng thái active / không active.
 */

export interface IconProps {
  /** Kích thước hiển thị (px). */
  size?: number;
}

function base(size: number) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
}

/** Tạ đòn — biểu tượng tập luyện. */
export function IconDumbbell({ size = 18 }: IconProps) {
  return (
    <svg {...base(size)} aria-hidden="true">
      {/* đòn tạ */}
      <path d="M7.5 12h9" />
      {/* tạ trái: 2 tấm */}
      <rect x="1.6" y="9.2" width="2.2" height="5.6" rx="1" />
      <rect x="3.8" y="7.6" width="2.9" height="8.8" rx="1.2" />
      {/* tạ phải: 2 tấm */}
      <rect x="20.2" y="9.2" width="2.2" height="5.6" rx="1" />
      <rect x="17.3" y="7.6" width="2.9" height="8.8" rx="1.2" />
    </svg>
  );
}

/** Cột cao dần — biểu tượng thống kê. */
export function IconChart({ size = 18 }: IconProps) {
  return (
    <svg {...base(size)} aria-hidden="true">
      {/* trục */}
      <path d="M3.6 20.4h16.8" />
      {/* 3 cột tăng dần, nét đặc để dễ nhìn ở cỡ nhỏ */}
      <rect x="5" y="13.4" width="3.6" height="5.4" rx="1.1" fill="currentColor" stroke="none" />
      <rect x="10.2" y="9.6" width="3.6" height="9.2" rx="1.1" fill="currentColor" stroke="none" />
      <rect x="15.4" y="5.4" width="3.6" height="13.4" rx="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Sách mở — biểu tượng học từ vựng. */
export function IconBook({ size = 18 }: IconProps) {
  return (
    <svg {...base(size)} aria-hidden="true">
      {/* gáy giữa, hai trang mở */}
      <path d="M12 6.6v12.8" />
      <path d="M12 8.2C10.4 6.9 8.2 6.3 5.4 6.5a.9.9 0 0 0-.8.9v9.4c0 .5.4.9.9.9 2.8-.2 5 .5 6.5 1.8" />
      <path d="M12 8.2c1.6-1.3 3.8-1.9 6.6-1.7a.9.9 0 0 1 .8.9v9.4c0 .5-.4.9-.9.9-2.8-.2-5 .5-6.5 1.8" />
    </svg>
  );
}

export function IconMusic({ size = 18 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 18V5l11-2v13" />
      <circle cx="6.5" cy="18" r="2.5" />
      <circle cx="17.5" cy="16" r="2.5" />
    </svg>
  );
}

/** Con mắt Nhãn Thần — tab riêng thay mục Music (bản 4.5). */
export function IconEye({ size = 18 }: IconProps) {
  return (
    <svg {...base(size)} aria-hidden="true">
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3.2" />
      <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}
