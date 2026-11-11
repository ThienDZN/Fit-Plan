import { stepGoalOf } from './formulas';
import { baseKcalFor, kgForDay, legacyStreakCrystals, streakBonus, streakOf } from './summary';
import { taskCrystals } from './tasks';
import type { Day, Settings, ShopState, Store } from './types';

/**
 * Tinh thạch không gian: tiền trong app.
 *
 * Nguồn thu (từ bản 4.0):
 *  - Mỗi nhiệm vụ ngày hoàn thành: 1–3 tinh thạch (xem DAILY_TASKS), tính khi chốt ngày.
 *  - Thưởng chuỗi: bấm nhận mỗi ngày cạnh ô chuỗi (streakBonus).
 *
 * Số dư = thưởng chốt từ bản cũ + thưởng nhiệm vụ tính lại từ dữ liệu ngày
 * + thưởng chuỗi đã nhận − tổng đã tiêu. Tính lại từ dữ liệu ngày nên sửa
 * đi sửa lại một ngày không bị cộng thưởng hai lần.
 */

/** Luật thưởng cũ (trước 4.0), chỉ dùng để chốt số dư lúc nâng cấp. */
const LEGACY_REWARD = { taskOk: 10, steps: 5 } as const;

function legacyCrystalsForDay(day: Day, settings: Settings): number {
  let n = 0;
  if (day.res === 'ok') n += LEGACY_REWARD.taskOk;
  if (day.res != null && day.steps != null && day.steps >= stepGoalOf(settings)) n += LEGACY_REWARD.steps;
  return n;
}

/** Tinh thạch kiếm theo luật cũ của các ngày trước `before` (ngày nâng cấp). */
export function legacyEarned(store: Store, before: string): number {
  const days = Object.entries(store.days)
    .filter(([k]) => k < before)
    .reduce((sum, [, d]) => sum + legacyCrystalsForDay(d, store.settings), 0);
  return days + legacyStreakCrystals(store, before);
}

/** Tinh thạch nhiệm vụ của một ngày theo luật mới. */
export function crystalsForDay(store: Store, dateKey: string, day: Day): number {
  return taskCrystals(day, kgForDay(store, dateKey), store.settings, baseKcalFor(store, dateKey));
}

export function crystalsEarned(store: Store): number {
  const { until, crystals } = store.shop.legacy ?? { until: '', crystals: 0 };
  const days = Object.entries(store.days)
    .filter(([k]) => k >= until)
    .reduce((sum, [k, d]) => sum + crystalsForDay(store, k, d), 0);
  const claims = Object.values(store.shop.streakClaims ?? {}).reduce((a, b) => a + b, 0);
  return crystals + days + claims;
}

/** Nhận thưởng chuỗi hôm nay; null nếu chưa đủ chuỗi hoặc đã nhận. */
export function claimStreak(store: Store, todayKey: string): ShopState | null {
  const claimed = store.shop.streakClaims ?? {};
  if (claimed[todayKey] != null) return null;
  const n = streakBonus(streakOf(store, todayKey).current);
  if (n <= 0) return null;
  return { ...store.shop, streakClaims: { ...claimed, [todayKey]: n } };
}

export function crystalsSpent(shop: ShopState): number {
  return shop.purchases.reduce((sum, p) => sum + p.price, 0);
}

export function crystalBalance(store: Store): number {
  return crystalsEarned(store) - crystalsSpent(store.shop);
}

export type ShopKind = 'voice' | 'effect' | 'skin' | 'ticket';

export interface ShopItem {
  id: string;
  kind: ShopKind;
  price: number;
}

/** Danh mục shop. Tên và mô tả nằm trong STR.shop.items. */
export const SHOP_ITEMS: ShopItem[] = [
  // Giảm giá (bản 4.1): âm thanh, hiệu ứng, skin chỉ 100–200 tinh thạch một lần mua.
  // Mục Vật phẩm (vé) giữ giá cũ.
  { id: 'voice-radar', kind: 'voice', price: 100 },
  { id: 'voice-crystal', kind: 'voice', price: 110 },
  { id: 'voice-mech', kind: 'voice', price: 130 },
  { id: 'voice-void', kind: 'voice', price: 150 },
  { id: 'voice-pixel', kind: 'voice', price: 110 },
  { id: 'voice-chime', kind: 'voice', price: 120 },
  { id: 'voice-alien', kind: 'voice', price: 140 },
  { id: 'voice-whale', kind: 'voice', price: 160 },
  { id: 'fx-burst', kind: 'effect', price: 120 },
  { id: 'fx-trail', kind: 'effect', price: 140 },
  { id: 'fx-meteor', kind: 'effect', price: 150 },
  { id: 'fx-aurora', kind: 'effect', price: 170 },
  { id: 'fx-ripple', kind: 'effect', price: 130 },
  { id: 'fx-fireflies', kind: 'effect', price: 150 },
  { id: 'fx-scan', kind: 'effect', price: 160 },
  { id: 'skin-ember', kind: 'skin', price: 160 },
  { id: 'skin-frost', kind: 'skin', price: 160 },
  { id: 'skin-void', kind: 'skin', price: 190 },
  { id: 'skin-pixel', kind: 'skin', price: 170 },
  { id: 'skin-cyber', kind: 'skin', price: 180 },
  { id: 'skin-holo', kind: 'skin', price: 190 },
  { id: 'skin-robot', kind: 'skin', price: 180 },
  { id: 'skin-galaxy', kind: 'skin', price: 200 },
  { id: 'skin-thunder', kind: 'skin', price: 200 },
  { id: 'ticket-body', kind: 'ticket', price: 120 },
  { id: 'ticket-streak', kind: 'ticket', price: 450 },
];

export const itemById = (id: string): ShopItem | undefined => SHOP_ITEMS.find((i) => i.id === id);

export function emptyShop(): ShopState {
  return {
    purchases: [],
    owned: [],
    equipped: { effects: [] },
    tickets: 0,
    streakTickets: 0,
    streakSaves: [],
    streakClaims: {},
    legacy: { until: '', crystals: 0 },
  };
}

/** Đã mua vé `id` trong tháng của `dateKey` chưa (mỗi loại vé mỗi tháng mua 1 lần). */
export function ticketBoughtThisMonth(shop: ShopState, dateKey: string, id = 'ticket-body'): boolean {
  const month = dateKey.slice(0, 7);
  return shop.purchases.some((p) => p.id === id && p.date.slice(0, 7) === month);
}

/** Vé cứu chuỗi giữ tối đa bao nhiêu vé chưa dùng. */
export const MAX_STREAK_TICKETS = 1;

export type BuyBlock = 'owned' | 'funds' | 'monthly' | 'holding' | 'unknown';

/** Lý do không mua được, hoặc null nếu mua được. */
export function canBuy(store: Store, id: string, dateKey: string): BuyBlock | null {
  const item = itemById(id);
  if (!item) return 'unknown';
  if (item.kind !== 'ticket' && store.shop.owned.includes(id)) return 'owned';
  if (item.kind === 'ticket' && ticketBoughtThisMonth(store.shop, dateKey, id)) return 'monthly';
  if (id === 'ticket-streak' && store.shop.streakTickets >= MAX_STREAK_TICKETS) return 'holding';
  if (crystalBalance(store) < item.price) return 'funds';
  return null;
}

/** Mua (đã kiểm tra canBuy). Âm thanh / skin mua xong tự trang bị luôn. */
export function buy(shop: ShopState, id: string, dateKey: string, ts: number): ShopState {
  const item = itemById(id);
  if (!item) return shop;
  const purchases = [...shop.purchases, { id, price: item.price, date: dateKey, ts }];
  if (id === 'ticket-streak') return { ...shop, purchases, streakTickets: shop.streakTickets + 1 };
  if (item.kind === 'ticket') return { ...shop, purchases, tickets: shop.tickets + 1 };
  const owned = shop.owned.includes(id) ? shop.owned : [...shop.owned, id];
  return { ...shop, purchases, owned, equipped: equip({ ...shop, owned }.equipped, item, true) };
}

function equip(eq: ShopState['equipped'], item: ShopItem, on: boolean): ShopState['equipped'] {
  if (item.kind === 'voice') return { ...eq, voice: on ? item.id : undefined };
  if (item.kind === 'skin') return { ...eq, skin: on ? item.id : undefined };
  if (item.kind === 'effect') {
    const rest = eq.effects.filter((e) => e !== item.id);
    return { ...eq, effects: on ? [...rest, item.id] : rest };
  }
  return eq;
}

/** Bật/tắt món đã sở hữu. Âm thanh và skin chỉ dùng một món một lúc. */
export function toggleEquip(shop: ShopState, id: string, on: boolean): ShopState {
  const item = itemById(id);
  if (!item || !shop.owned.includes(id)) return shop;
  return { ...shop, equipped: equip(shop.equipped, item, on) };
}

export function isEquipped(shop: ShopState, id: string): boolean {
  const e = shop.equipped;
  return e.voice === id || e.skin === id || e.effects.includes(id);
}

/** Dùng vé cứu chuỗi cho ngày `dateKey`; null nếu hết vé hoặc ngày đó đã được cứu. */
export function rescueStreak(shop: ShopState, dateKey: string): ShopState | null {
  if (shop.streakTickets <= 0 || shop.streakSaves.includes(dateKey)) return null;
  return { ...shop, streakTickets: shop.streakTickets - 1, streakSaves: [...shop.streakSaves, dateKey] };
}

/** Dùng một vé cập nhật cơ thể; trả về shop mới hoặc null nếu hết vé. */
export function spendTicket(shop: ShopState): ShopState | null {
  return shop.tickets > 0 ? { ...shop, tickets: shop.tickets - 1 } : null;
}
