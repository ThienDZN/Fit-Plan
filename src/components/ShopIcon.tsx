/**
 * Icon cửa hàng: gian hàng "chợ đen ngoài hành tinh" — mái sọc aqua, quầy, tinh thạch
 * tím trưng bày, viền kính neon cùng bộ với icon tinh thạch/hiện kim
 * (public/icon-cua-hang.svg). Dùng như ảnh để id gradient không đụng icon khác.
 */
export default function ShopIcon({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}icon-cua-hang.svg`}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={`shop-icon ${className}`.trim()}
    />
  );
}
