/** Kênh sự kiện hiệu ứng: nơi nào cũng gọi được, FxLayer lắng nghe. */
type RewardListener = (amount: number) => void;
type PreviewListener = (effectId: string) => void;
const rewardListeners = new Set<RewardListener>();
const previewListeners = new Set<PreviewListener>();

/** Chỗ người dùng chạm gần nhất: điểm xuất phát của tinh thạch bay về ví. */
let lastTap: { x: number; y: number; t: number } | null = null;
if (typeof window !== 'undefined') {
  window.addEventListener(
    'pointerdown',
    (e) => {
      lastTap = { x: e.clientX, y: e.clientY, t: Date.now() };
    },
    { capture: true, passive: true },
  );
}

/** Điểm chạm trong 4 giây gần nhất (null nếu lâu rồi không chạm). */
export function recentTap(): { x: number; y: number } | null {
  return lastTap && Date.now() - lastTap.t < 4000 ? { x: lastTap.x, y: lastTap.y } : null;
}

export function emitReward(amount: number) {
  if (amount > 0) rewardListeners.forEach((l) => l(amount));
}

export function onReward(l: RewardListener): () => void {
  rewardListeners.add(l);
  return () => {
    rewardListeners.delete(l);
  };
}

/** Xem thử một hiệu ứng trong shop (kể cả chưa mua) trong vài giây. */
export function previewEffect(effectId: string) {
  previewListeners.forEach((l) => l(effectId));
}

export function onPreview(l: PreviewListener): () => void {
  previewListeners.add(l);
  return () => {
    previewListeners.delete(l);
  };
}
