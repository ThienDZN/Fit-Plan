import { useCallback, useEffect, useState } from 'react';
import { spend } from '../core/hienkim';
import { evolution } from '../core/mascot';
import { nextProgress } from '../core/reading';
import { buy, canBuy, claimStreak, grantStreakSkin, rescueStreak, streakSkinProgress, toggleEquip, type BuyBlock } from '../core/shop';
import type { BodyCheck, BodyGoal, Day, HienKimState, Measurement, Settings, Store, VocabWord } from '../core/types';
import { applyProfile, type ProfileInput } from '../core/profile';
import { createDay } from '../storage/seed';
import { clearStore, emptyStore, loadStore, migrate, saveStore } from '../storage/storage';

export interface StoreApi {
  store: Store;
  ensureDay: (dateKey: string) => void;
  updateDay: (dateKey: string, updater: (d: Day) => Day) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  setWeight: (weekKey: string, kg: number | null) => void;
  setBodyCheck: (monthKey: string, check: BodyCheck) => void;
  /** Thêm hoặc ghi đè số đo theo ngày. */
  saveMeasurement: (m: Measurement) => void;
  /** Xoá số đo của một ngày. */
  deleteMeasurement: (date: string) => void;
  /** Đổi mục tiêu hình thể. */
  setGoal: (g: BodyGoal) => void;
  addWord: (word: VocabWord) => void;
  deleteWord: (id: string) => void;
  /** Ghi kết quả một lượt làm bài đọc. */
  saveReading: (topicId: string, score: number, total: number) => void;
  /** Đánh dấu các từ đã test đúng (nguyên liệu tiến hóa). */
  markMastered: (words: string[]) => void;
  /** Bỏ dấu đã thuộc (trả lời sai trong Thách đấu). */
  unmarkMastered: (words: string[]) => void;
  /** Tiến hóa Nhãn Thần lên dạng kế tiếp nếu đủ nguyên liệu; trả về dạng mới hoặc null. */
  evolveMascot: () => number | null;
  /** Sửa hiện kim không gian (nhận quà, thưởng, vé Thách đấu…). */
  updateHienKim: (fn: (hk: HienKimState) => HienKimState | null) => void;
  /** Mua một món trong shop; trả về lý do không mua được, hoặc null nếu đã mua. */
  buyItem: (id: string, dateKey: string) => BuyBlock | null;
  /** Bật/tắt món đã sở hữu. */
  equipItem: (id: string, on: boolean) => void;
  /** Dùng vé cứu chuỗi cho ngày vừa làm đứt chuỗi. */
  applyStreakSave: (dateKey: string) => void;
  /** Nhận thưởng chuỗi của ngày `dateKey` (mỗi ngày một lần). */
  claimStreakBonus: (dateKey: string) => void;
  /** Trao skin Nhãn Thần Đại Dương nếu chuỗi đã đủ ngày; trả true nếu vừa trao. */
  grantStreakSkinIfReady: (dateKey: string) => boolean;
  /** Lưu thông tin cơ thể ban đầu (màn nhập bắt buộc khi chưa có thông tin). */
  saveProfile: (p: ProfileInput) => void;
  clearAll: () => void;
  importJson: (raw: unknown) => void;
}

export function useStore(): StoreApi {
  const [store, setStore] = useState<Store>(() => loadStore());

  useEffect(() => {
    saveStore(store);
  }, [store]);

  const ensureDay = useCallback((dateKey: string) => {
    setStore((s) => {
      if (s.days[dateKey]) return s;
      return { ...s, days: { ...s.days, [dateKey]: createDay(dateKey) } };
    });
  }, []);

  const updateDay = useCallback((dateKey: string, updater: (d: Day) => Day) => {
    setStore((s) => {
      const current = s.days[dateKey] ?? createDay(dateKey);
      return { ...s, days: { ...s.days, [dateKey]: updater(current) } };
    });
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setStore((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
  }, []);

  const setWeight = useCallback((weekKey: string, kg: number | null) => {
    setStore((s) => {
      const weights = { ...s.weights };
      if (kg == null || Number.isNaN(kg)) delete weights[weekKey];
      else weights[weekKey] = kg;
      return { ...s, weights };
    });
  }, []);

  const setBodyCheck = useCallback((monthKey: string, check: BodyCheck) => {
    setStore((s) => ({ ...s, bodyChecks: { ...s.bodyChecks, [monthKey]: check } }));
  }, []);

  const saveMeasurement = useCallback((m: Measurement) => {
    setStore((s) => {
      // Một ngày chỉ giữ một bản ghi; đo lại thì ghi đè.
      const rest = s.measurements.filter((x) => x.date !== m.date);
      const list = [...rest, m].sort((a, b) => (a.date < b.date ? -1 : 1));
      // Cân nặng mới nhất cũng cập nhật cân tuần để biểu đồ khớp.
      return { ...s, measurements: list };
    });
  }, []);

  const deleteMeasurement = useCallback((date: string) => {
    setStore((s) => ({ ...s, measurements: s.measurements.filter((m) => m.date !== date) }));
  }, []);

  const setGoal = useCallback((g: BodyGoal) => {
    setStore((s) => ({ ...s, goal: { ...s.goal, ...g } }));
  }, []);

  const addWord = useCallback((word: VocabWord) => {
    setStore((s) => ({ ...s, toeicWords: [...s.toeicWords, word] }));
  }, []);

  const deleteWord = useCallback((id: string) => {
    setStore((s) => ({ ...s, toeicWords: s.toeicWords.filter((w) => w.id !== id) }));
  }, []);

  const saveReading = useCallback((topicId: string, score: number, total: number) => {
    setStore((s) => ({
      ...s,
      reading: { ...s.reading, [topicId]: nextProgress(s.reading[topicId], score, total, Date.now()) },
    }));
  }, []);

  const markMastered = useCallback((words: string[]) => {
    setStore((s) => {
      const now = Date.now();
      const mastered = { ...s.mastered };
      let changed = false;
      for (const w of words) {
        const key = w.trim().toLowerCase();
        if (key && mastered[key] == null) {
          mastered[key] = now;
          changed = true;
        }
      }
      return changed ? { ...s, mastered } : s;
    });
  }, []);

  const unmarkMastered = useCallback((words: string[]) => {
    setStore((s) => {
      const keys = words.map((w) => w.trim().toLowerCase()).filter((k) => s.mastered[k] != null);
      if (keys.length === 0) return s;
      const mastered = { ...s.mastered };
      for (const k of keys) delete mastered[k];
      return { ...s, mastered };
    });
  }, []);

  const evolveMascot = useCallback((): number | null => {
    const evo = evolution(store.mascotStage, store.hienKim.balance);
    if (!evo.canEvolve || !evo.next) return null;
    const next = evo.index + 1;
    const cost = evo.next.cost;
    setStore((s) => {
      if (s.mascotStage >= next) return s;
      const paid = spend(s.hienKim, cost);
      return paid ? { ...s, mascotStage: next, hienKim: paid } : s;
    });
    return next;
  }, [store.mascotStage, store.hienKim.balance]);

  /** Sửa hiện kim bằng một hàm thuần; hàm trả null = không đổi. */
  const updateHienKim = useCallback((fn: (hk: HienKimState) => HienKimState | null) => {
    setStore((s) => {
      const next = fn(s.hienKim);
      return next && next !== s.hienKim ? { ...s, hienKim: next } : s;
    });
  }, []);

  const buyItem = useCallback(
    (id: string, dateKey: string): BuyBlock | null => {
      const block = canBuy(store, id, dateKey);
      if (block) return block;
      setStore((s) => (canBuy(s, id, dateKey) ? s : { ...s, shop: buy(s.shop, id, dateKey, Date.now()) }));
      return null;
    },
    [store],
  );

  const equipItem = useCallback((id: string, on: boolean) => {
    setStore((s) => ({ ...s, shop: toggleEquip(s.shop, id, on) }));
  }, []);

  const applyStreakSave = useCallback((dateKey: string) => {
    setStore((s) => {
      const shop = rescueStreak(s.shop, dateKey);
      return shop ? { ...s, shop } : s;
    });
  }, []);

  const claimStreakBonus = useCallback((dateKey: string) => {
    setStore((s) => {
      const shop = claimStreak(s, dateKey);
      return shop ? { ...s, shop } : s;
    });
  }, []);

  const grantStreakSkinIfReady = useCallback(
    (dateKey: string): boolean => {
      if (!streakSkinProgress(store, dateKey).ready) return false;
      setStore((s) => (streakSkinProgress(s, dateKey).ready ? { ...s, shop: grantStreakSkin(s.shop, dateKey, Date.now()) } : s));
      return true;
    },
    [store],
  );

  const saveProfile = useCallback((p: ProfileInput) => {
    setStore((s) => applyProfile(s, p));
  }, []);

  const clearAll = useCallback(() => {
    clearStore();
    setStore(emptyStore());
  }, []);

  const importJson = useCallback((raw: unknown) => {
    setStore(migrate(raw));
  }, []);

  return {
    store,
    ensureDay,
    updateDay,
    updateSettings,
    setWeight,
    setBodyCheck,
    saveMeasurement,
    deleteMeasurement,
    setGoal,
    addWord,
    deleteWord,
    saveReading,
    markMastered,
    unmarkMastered,
    evolveMascot,
    updateHienKim,
    buyItem,
    equipItem,
    applyStreakSave,
    claimStreakBonus,
    grantStreakSkinIfReady,
    saveProfile,
    clearAll,
    importJson,
  };
}
