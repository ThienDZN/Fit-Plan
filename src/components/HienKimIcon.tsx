/**
 * Hiện kim không gian: khối vuông vàng trong suốt (bản 4.5).
 * Thân vuông màu vàng mờ, viền vàng sáng, một mặt chéo phản quang và lõi
 * sáng ở giữa để trông như khối kính vàng lơ lửng.
 */
export default function HienKimIcon({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      className={`hienkim-icon ${className}`.trim()}
    >
      <rect x="3.5" y="3.5" width="17" height="17" rx="2.6" fill="#ffd23f" fillOpacity="0.28" stroke="#ffd23f" strokeWidth="1.6" />
      <rect x="7" y="7" width="10" height="10" rx="1.4" fill="#ffe680" fillOpacity="0.35" stroke="#fff3b0" strokeOpacity="0.7" strokeWidth="0.8" />
      <path d="M5.2 9.5 9.5 5.2M5.2 13.4 13.4 5.2" stroke="#fffbe6" strokeOpacity="0.75" strokeWidth="1" strokeLinecap="round" />
      <circle cx="12" cy="12" r="1.6" fill="#fffbe6" fillOpacity="0.9" />
    </svg>
  );
}
