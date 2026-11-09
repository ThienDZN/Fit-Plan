import { useEffect, useRef } from 'react';

/**
 * Nút Back của Android (và nút Back trình duyệt) đóng lớp trên cùng đang mở:
 * hộp thoại, màn hình chi tiết… Mỗi lớp đăng ký một handler; Back gọi handler
 * đăng ký sau cùng. Không còn lớp nào thì thoát app như bình thường.
 */
interface Entry {
  run: () => void;
}

const stack: Entry[] = [];

/** Gọi handler trên cùng. Trả true nếu đã xử lý (MainActivity dựa vào giá trị này). */
function handleBack(): boolean {
  const top = stack[stack.length - 1];
  if (!top) return false;
  top.run();
  return true;
}

export function useBackHandler(active: boolean, onBack: () => void): void {
  const ref = useRef(onBack);
  useEffect(() => {
    ref.current = onBack;
  }, [onBack]);

  useEffect(() => {
    if (!active) return;
    const entry: Entry = { run: () => ref.current() };
    stack.push(entry);
    return () => {
      const i = stack.indexOf(entry);
      if (i >= 0) stack.splice(i, 1);
    };
  }, [active]);
}

declare global {
  interface Window {
    /** MainActivity.java gọi hàm này khi bấm Back; true = web đã xử lý. */
    __fitplanBack?: () => boolean;
    Capacitor?: { isNativePlatform?: () => boolean };
  }
}

/** Gắn một lần lúc khởi động app. */
export function installBackHandler(): void {
  const w = window;
  w.__fitplanBack = handleBack;
  // Trên Android, MainActivity tự gọi __fitplanBack. Trên trình duyệt thì
  // giữ một mục lịch sử giả để bắt sự kiện Back.
  if (w.Capacitor?.isNativePlatform?.()) return;
  history.pushState({ fitplan: true }, '');
  window.addEventListener('popstate', () => {
    if (handleBack()) history.pushState({ fitplan: true }, '');
    else history.back();
  });
}
