import { useCallback, useEffect, useState } from 'react';
import type { BodyCheck, BodyGoal, Day, Measurement, Settings, Store, VocabWord } from '../core/types';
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
    clearAll,
    importJson,
  };
}
