import { stepGoalOf } from './formulas';
import { addDays } from './dates';
import { baseKcalFor, kgForDay, legacyStreakCrystals, streakBonus, streakDay, streakOf } from './summary';
import { settingsFor } from './targets';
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
  return taskCrystals(day, kgForDay(store, dateKey), settingsFor(store, dateKey), baseKcalFor(store, dateKey));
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
  { id: 'voice-wave', kind: 'voice', price: 120 },
  { id: 'voice-bubble', kind: 'voice', price: 110 },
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
  { id: 'skin-ocean', kind: 'skin', price: 200 },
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
export function ticketBoughtThisMonth(shop: ShopState, dateKey: string, id = 'ticket-streak'): boolean {
  const month = dateKey.slice(0, 7);
  return shop.purchases.some((p) => p.id === id && p.date.slice(0, 7) === month);
}

/** Vé cứu chuỗi giữ tối đa bao nhiêu vé chưa dùng. */
export const MAX_STREAK_TICKETS = 1;

/**
 * SỰ KIỆN nhận skin mới nhất (Nhãn Thần Đại Dương) miễn phí.
 *
 * - Mở lúc 12:00 ngày 4/12/2026, kết thúc hết ngày 14/12/2026 (người dùng còn trọn ngày 14).
 * - Cần chuỗi kỷ luật 10 ngày liên tiếp TÍNH TRONG THỜI GIAN SỰ KIỆN (ngày trước 4/12 không tính).
 *   Đủ 10 ngày thì tự nhận ngay. Đứt chuỗi thì mất tiến độ và phải tích lại; hết sự kiện mà chưa
 *   đủ thì không nhận được miễn phí nữa.
 * - Trong lúc chờ và trong sự kiện skin không mua bằng tinh thạch; sau sự kiện skin quay lại
 *   shop với giá thường. Đã nhận rồi thì giữ vĩnh viễn.
 * Mốc giờ tính theo giờ máy người dùng.
 */
export const STREAK_SKIN = { id: 'skin-ocean', days: 10 } as const;

/** Khoá ngày bắt đầu/kết thúc sự kiện (đầu và cuối đều tính). */
export const EVENT_START_KEY = '2026-12-04';
export const EVENT_END_KEY = '2026-12-14';
/** Giờ mở sự kiện ở ngày bắt đầu. */
export const EVENT_OPEN_HOUR = 12;

export type EventPhase = 'upcoming' | 'live' | 'ended';

const keyToDate = (key: string, h = 0, m = 0, sec = 0, ms = 0): Date => {
  const [y, mo, d] = key.split('-').map(Number);
  return new Date(y, mo - 1, d, h, m, sec, ms);
};

/** Mở lúc 12:00 ngày bắt đầu; hết lúc 23:59:59 ngày kết thúc. */
export function eventPhase(now: Date = new Date()): EventPhase {
  if (now < keyToDate(EVENT_START_KEY, EVENT_OPEN_HOUR)) return 'upcoming';
  if (now > keyToDate(EVENT_END_KEY, 23, 59, 59, 999)) return 'ended';
  return 'live';
}

/** Số ngày còn lại tính cả hôm nay (0 nếu sự kiện đã hết). */
export function eventDaysLeft(todayKey: string): number {
  const end = keyToDate(EVENT_END_KEY).getTime();
  const today = keyToDate(todayKey).getTime();
  return Math.max(0, Math.round((end - today) / 86400000) + 1);
}

export interface StreakSkinProgress {
  phase: EventPhase;
  /** Chuỗi liên tiếp tính trong sự kiện. */
  current: number;
  target: number;
  owned: boolean;
  /** Đang trong sự kiện, đủ chuỗi mà chưa nhận (sẽ được trao tự động). */
  ready: boolean;
  /** Số ngày còn lại của sự kiện (tính cả hôm nay). */
  daysLeft: number;
}

/** Số ngày chốt liên tiếp (tính tới hôm nay, hoặc hôm qua nếu hôm nay chưa chốt), không lùi quá `floorKey`. */
function streakSince(store: Store, todayKey: string, floorKey: string): number {
  const saved = new Set(store.shop?.streakSaves ?? []);
  let cursor = streakDay(store.days[todayKey]) ? todayKey : addDays(todayKey, -1);
  let n = 0;
  while (cursor >= floorKey) {
    if (saved.has(cursor)) {
      // Ngày đã dùng vé cứu chuỗi: đi tiếp, không cộng.
    } else if (streakDay(store.days[cursor])) {
      n++;
    } else {
      break;
    }
    cursor = addDays(cursor, -1);
  }
  return n;
}

export function streakSkinProgress(store: Store, todayKey: string, now: Date = new Date()): StreakSkinProgress {
  const phase = eventPhase(now);
  const owned = store.shop.owned.includes(STREAK_SKIN.id);
  const current = phase === 'upcoming' ? 0 : streakSince(store, todayKey, EVENT_START_KEY);
  return {
    phase,
    current,
    target: STREAK_SKIN.days,
    owned,
    ready: phase === 'live' && !owned && current >= STREAK_SKIN.days,
    daysLeft: phase === 'ended' ? 0 : eventDaysLeft(todayKey),
  };
}

/** Trao skin sự kiện (miễn phí, tự trang bị); không đổi gì nếu đã có. Ghi vào lịch sử với giá 0. */
export function grantStreakSkin(shop: ShopState, dateKey: string, ts: number): ShopState {
  if (shop.owned.includes(STREAK_SKIN.id)) return shop;
  const item = itemById(STREAK_SKIN.id);
  if (!item) return shop;
  const owned = [...shop.owned, STREAK_SKIN.id];
  return {
    ...shop,
    purchases: [...shop.purchases, { id: item.id, price: 0, date: dateKey, ts }],
    owned,
    equipped: equip(shop.equipped, item, true),
  };
}

export type BuyBlock = 'owned' | 'funds' | 'monthly' | 'holding' | 'streak' | 'unknown';

/** Lý do không mua được, hoặc null nếu mua được. */
export function canBuy(store: Store, id: string, dateKey: string, now: Date = new Date()): BuyBlock | null {
  const item = itemById(id);
  if (!item) return 'unknown';
  if (item.kind !== 'ticket' && store.shop.owned.includes(id)) return 'owned';
  // Skin sự kiện: chờ và trong sự kiện chỉ nhận bằng chuỗi, không mua được; hết sự kiện mới mua như thường.
  if (id === STREAK_SKIN.id && eventPhase(now) !== 'ended') return 'streak';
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

