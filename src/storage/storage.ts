import { DEFAULTS } from '../config';
import { todayKey } from '../core/dates';
import { emptyHienKim, migrateHienKim } from '../core/hienkim';
import { emptyShop, legacyEarned } from '../core/shop';
import type { BodyCheck, Measurement, Settings, ShopState, Store } from '../core/types';

export const STORAGE_KEY = 'fitplan.store';
/**
 * 3 = bản 4.0: bỏ thông tin cá nhân mẫu, nhiệm vụ ngày 1–3 tinh thạch,
 * thưởng chuỗi bấm nhận. Dữ liệu < 3 được nâng cấp trong migrate().
 */
export const SCHEMA_VERSION = 4;
/* 4 = bản 4.5: thêm `hienKim` (hiện kim không gian). Dữ liệu 3 chỉ cần thêm trường mặc định. */
/** Bản sao dữ liệu gốc trước khi nâng cấp lên 4.0 (phòng khi cần khôi phục). */
export const PRE_V4_BACKUP_KEY = 'fitplan.store.pre-v4';

/** Cài đặt mặc định: không chứa thông tin cá nhân, người dùng tự nhập lúc mở app lần đầu. */
export function defaultSettings(): Settings {
  return {
    base: DEFAULTS.base,
    def: DEFAULTS.def,
    goal: DEFAULTS.goal,
    sug: DEFAULTS.sug,
    protMin: DEFAULTS.protMin,
    alarm: DEFAULTS.alarm,
  };
}

/**
 * Thông tin cá nhân mà bản trước 4.0 tự nạp sẵn (phiếu InBody 14/09/2026).
 * Chỉ dùng khi nâng cấp dữ liệu cũ thiếu các trường này, để máy đang dùng
 * không bị mất số liệu; cài mới thì không nạp.
 */
const PRE_V4_PROFILE: Partial<Settings> = { heightCm: 175, age: 30, gender: 'male', activity: 'moderate' };

function preV4BodyCheck(): Record<string, BodyCheck> {
  return {
    '2026-09': {
      kg: 78.1,
      smm: 34.4,
      fatPct: 22.5,
      bmi: 25.5,
      bmr: 1730,
      activity: 'moderate',
      note: 'Phiếu InBody 14/09/2026',
      ts: new Date('2026-09-14T08:00:00+07:00').getTime(),
    },
  };
}

/** Chuyển bản ghi InBody cũ sang một lần đo trong mảng mới. */
export function measurementFromCheck(key: string, c: BodyCheck): Measurement {
  // bodyChecks dùng khoá 'YYYY-MM'; lấy ngày 14 cho khớp phiếu gốc.
  const day = c.ts ? new Date(c.ts).getDate() : 14;
  return {
    date: `${key}-${String(day).padStart(2, '0')}`,
    source: 'scale',
    weight: c.kg,
    bodyFatPct: c.fatPct > 0 ? c.fatPct : undefined,
    muscleKg: c.smm > 0 ? c.smm : undefined,
    bmr: c.bmr > 0 ? c.bmr : undefined,
    note: c.note || undefined,
  };
}

export function emptyStore(): Store {
  return {
    schemaVersion: SCHEMA_VERSION,
    days: {},
    weights: {},
    settings: defaultSettings(),
    // Sổ từ vựng trống lúc đầu: chỉ có từ người dùng bấm "Học".
    toeicWords: [],
    bodyChecks: {},
    measurements: [],
    goal: {},
    reading: {},
    mastered: {},
    mascotStage: 0,
    shop: emptyShop(),
    hienKim: emptyHienKim(),
  };
}

/** Đọc shop từ dữ liệu cũ/nhập ngoài, bỏ qua trường hỏng. */
function migrateShop(raw: unknown): ShopState {
  const base = emptyShop();
  if (!raw || typeof raw !== 'object') return base;
  const s = raw as Partial<ShopState>;
  const eq = (s.equipped && typeof s.equipped === 'object' ? s.equipped : {}) as Partial<ShopState['equipped']>;
  // Kim Nhãn đã đổi thành Thần Sét Nhãn: chuyển quyền sở hữu / đang mặc sang id mới.
  const rename = (id: unknown) => (id === 'skin-gold' ? 'skin-thunder' : id);
  const purchases = Array.isArray(s.purchases)
    ? s.purchases.filter((p) => p && typeof p.id === 'string' && typeof p.price === 'number')
    : [];
  // Chỉ giữ món đã thật sự mua (có trong lịch sử mua); món có sẵn từ bản thử bị gỡ.
  const paid = new Set(purchases.map((p) => rename(p.id)));
  const owned = Array.isArray(s.owned)
    ? s.owned.map(rename).filter((x): x is string => typeof x === 'string' && paid.has(x))
    : [];
  const keep = (id: unknown) => {
    const x = rename(id);
    return typeof x === 'string' && owned.includes(x) ? x : undefined;
  };
  const claims: Record<string, number> = {};
  if (s.streakClaims && typeof s.streakClaims === 'object') {
    for (const [k, v] of Object.entries(s.streakClaims)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === 'number' && v > 0) claims[k] = Math.floor(v);
    }
  }
  const lg = s.legacy;
  return {
    purchases,
    owned,
    equipped: {
      voice: keep(eq.voice),
      skin: keep(eq.skin),
      effects: Array.isArray(eq.effects) ? eq.effects.filter((x) => typeof x === 'string' && owned.includes(x)) : [],
    },
    tickets: typeof s.tickets === 'number' && s.tickets > 0 ? Math.floor(s.tickets) : 0,
    streakTickets:
      typeof s.streakTickets === 'number' && s.streakTickets > 0 ? Math.floor(s.streakTickets) : 0,
    streakSaves: Array.isArray(s.streakSaves)
      ? s.streakSaves.filter((d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))
      : [],
    streakClaims: claims,
    legacy:
      lg && typeof lg === 'object' && typeof lg.until === 'string' && typeof lg.crystals === 'number'
        ? { until: lg.until, crystals: Math.max(0, Math.floor(lg.crystals)) }
        : { until: '', crystals: 0 },
  };
}

/** Có ít nhất một bản ghi InBody dùng được. */
function hasChecks(v: unknown): v is Record<string, BodyCheck> {
  return (
    !!v &&
    typeof v === 'object' &&
    Object.values(v as Record<string, unknown>).some(
      (c) => !!c && typeof c === 'object' && Number((c as { kg?: number }).kg) > 0,
    )
  );
}

export function migrate(raw: unknown, today: string = todayKey()): Store {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Partial<Store>;
  const base = emptyStore();
  // Dữ liệu từ bản trước 4.0: giữ nguyên thông tin cá nhân đã dùng và chốt số dư tinh thạch.
  const preV4 = !(typeof obj.schemaVersion === 'number' && obj.schemaVersion >= 3);
  // Bản cũ tự nạp ~100 từ mẫu (id 'lib-…') vào sổ; gỡ đi, giữ từ người dùng tự học.
  const toeicWords = Array.isArray(obj.toeicWords)
    ? obj.toeicWords.filter((w) => !(typeof w?.id === 'string' && w.id.startsWith('lib-')))
    : base.toeicWords;
  const settings: Settings = {
    ...base.settings,
    ...(preV4 ? PRE_V4_PROFILE : {}),
    ...(obj.settings && typeof obj.settings === 'object' ? obj.settings : {}),
  };
  // Bản cũ tự nạp phiếu InBody nếu chưa có; giữ hành vi đó cho dữ liệu cũ để số liệu không đổi.
  const fallbackChecks = preV4 ? preV4BodyCheck() : {};
  const bodyChecks = hasChecks(obj.bodyChecks) ? obj.bodyChecks : fallbackChecks;
  const store: Store = {
    schemaVersion: SCHEMA_VERSION,
    days: obj.days && typeof obj.days === 'object' ? obj.days : {},
    weights: obj.weights && typeof obj.weights === 'object' ? obj.weights : {},
    settings,
    toeicWords,
    bodyChecks,
    measurements:
      Array.isArray(obj.measurements) && obj.measurements.length
        ? obj.measurements
        : Object.entries(bodyChecks).map(([k, c]) => measurementFromCheck(k, c)),
    goal: obj.goal && typeof obj.goal === 'object' ? obj.goal : preV4 ? { weight: 70 } : base.goal,
    reading: obj.reading && typeof obj.reading === 'object' ? obj.reading : {},
    mastered: obj.mastered && typeof obj.mastered === 'object' ? obj.mastered : {},
    mascotStage: typeof obj.mascotStage === 'number' ? obj.mascotStage : 0,
    shop: migrateShop(obj.shop),
    hienKim: migrateHienKim(obj.hienKim),
  };
  if (preV4) {
    // Chốt toàn bộ tinh thạch đã kiếm theo luật cũ (các ngày trước hôm nay)
    // để số dư sau nâng cấp đúng bằng số dư trước nâng cấp.
    store.shop = { ...store.shop, legacy: { until: today, crystals: legacyEarned(store, today) } };
  }
  return store;
}

export function loadStore(): Store {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as Partial<Store>;
    // Lần đầu mở bản 4.0: cất một bản sao nguyên vẹn dữ liệu cũ trước khi nâng cấp.
    if (!(typeof parsed?.schemaVersion === 'number' && parsed.schemaVersion >= 3)) {
      try {
        if (!localStorage.getItem(PRE_V4_BACKUP_KEY)) localStorage.setItem(PRE_V4_BACKUP_KEY, raw);
      } catch {
        // Hết chỗ lưu: vẫn nâng cấp bình thường.
      }
    }
    return migrate(parsed);
  } catch {
    // Dữ liệu hỏng: cất bản gốc sang khoá khác trước khi app ghi đè bằng dữ liệu trống.
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) localStorage.setItem(`${STORAGE_KEY}.broken-${Date.now()}`, raw);
    } catch {
      // bỏ qua
    }
    return emptyStore();
  }
}

export function saveStore(store: Store): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

export function clearStore(): void {
  localStorage.removeItem(STORAGE_KEY);
}
