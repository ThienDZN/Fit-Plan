import type { ReactElement } from 'react';
/** Icon nét đơn sắc dùng thay emoji: theo màu chữ (currentColor), cùng độ dày nét. */
export type UiIconName = 'camera' | 'image' | 'flame' | 'lock' | 'turtle';

const PATHS: Record<UiIconName, ReactElement> = {
  camera: (
    <>
      <path d="M4 8.5A1.5 1.5 0 0 1 5.5 7H8l1.4-2h5.2L16 7h2.5A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z" />
      <circle cx="12" cy="13" r="3.4" />
    </>
  ),
  image: (
    <>
      <rect x="4" y="5" width="16" height="14" rx="2" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="m4.5 17 4.5-4.5 3.5 3.5 2.5-2.5 4.5 4" />
    </>
  ),
  flame: <path d="M12 3c.5 3.2 4.5 5 4.5 10a4.5 4.5 0 0 1-9 0c0-1.7.8-3 1.8-4 .2 1.2.9 2 1.7 2.3C11 8.5 11 5.5 12 3z" />,
  lock: (
    <>
      <rect x="5.5" y="10.5" width="13" height="9" rx="2" />
      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
    </>
  ),
  turtle: (
    <>
      <path d="M5 15a7 6 0 0 1 14 0z" />
      <path d="M9 15V9.7M15 15V9.7M7 12.5h10" />
      <path d="M19 13.5h2.2M5 15.5l-1.7 1.8M9 15l-.6 2.3M15 15l.6 2.3" />
    </>
  ),
};

export default function UiIcon({ name, size = 16 }: { name: UiIconName; size?: number }) {
  return (
    <svg
      className="ui-icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  );
}
