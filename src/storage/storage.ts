import { DEFAULTS } from '../config';
import type { Settings, Store } from '../core/types';
import { libraryWords } from '../data/toeic';

export const STORAGE_KEY = 'fitplan.store';
export const SCHEMA_VERSION = 2;



export function defaultSettings(): Settings {
  return {
    base: DEFAULTS.base,
    def: DEFAULTS.def,
    goal: DEFAULTS.goal,
    sug: DEFAULTS.sug,
    protMin: DEFAULTS.protMin,
    alarm: DEFAULTS.alarm,
    // số liệu từ phiếu InBody 14/09/2026
    heightCm: 175,
    age: 30,
    gender: 'male',
    activity: 'moderate',
  };
}

/**
 * Bản ghi InBody đầu tiên: phiếu đo ngày 14/09/2026.
 * Chỉ nhập các cột app dùng; số liệu còn lại của phiếu (khối lượng
 * mỡ 17.5 kg, khối lượng cơ thân 27.5 kg, WHR 0.90) không bắt buộc.
 */
function firstBodyCheck(): Record<string, import('../core/types').BodyCheck> {
  return {
    '2026-09': {
      kg: 78.1,
      smm: 34.4,
      fatPct: 22.5,
      bmi: 25.5,
      bmr: 1730, // Mifflin-St Jeor: 78.1 kg, 175 cm, nam 30 tuổi
      activity: 'moderate',
      note: 'Phiếu InBody 14/09/2026',
      ts: new Date('2026-09-14T08:00:00+07:00').getTime(),
    },
  };
}

export function emptyStore(): Store {
  return {
    schemaVersion: SCHEMA_VERSION,
    days: {},
    weights: {},
    settings: defaultSettings(),
    toeicWords: libraryWords(),
    bodyChecks: firstBodyCheck(),
  };
}

export function migrate(raw: unknown): Store {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Partial<Store>;
  const base = emptyStore();
  const toeicWords = Array.isArray(obj.toeicWords) ? obj.toeicWords : base.toeicWords;
  return {
    schemaVersion: SCHEMA_VERSION,
    days: obj.days && typeof obj.days === 'object' ? obj.days : {},
    weights: obj.weights && typeof obj.weights === 'object' ? obj.weights : {},
    settings: {
      ...base.settings,
      ...(obj.settings && typeof obj.settings === 'object' ? obj.settings : {}),
    },
    toeicWords,
    bodyChecks: obj.bodyChecks && typeof obj.bodyChecks === 'object' ? obj.bodyChecks : {},
  };
}

export function loadStore(): Store {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyStore();
    return migrate(JSON.parse(raw));
  } catch {
    return emptyStore();
  }
}

export function saveStore(store: Store): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

export function clearStore(): void {
  localStorage.removeItem(STORAGE_KEY);
}
