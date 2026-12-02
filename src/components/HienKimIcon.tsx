/**
 * Hiện kim: khối kính bo tròn aqua khắc hành tinh có vành (file SVG riêng của
 * người dùng, public/icon-hien-kim.svg). Dùng như ảnh để id gradient trong file
 * không đụng id của icon khác trên trang.
 */
export default function HienKimIcon({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}icon-hien-kim.svg`}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={`hienkim-icon ${className}`.trim()}
    />
  );
}
