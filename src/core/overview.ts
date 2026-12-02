import { activityById } from '../config';
import { addDays, parseDateKey } from './dates';
import { out, sessionKcal } from './formulas';
import { baseKcalFor, burnForDay, dayKind, kgForDay, streakOf, type DayKind } from './summary';
import { settingsFor } from './targets';
import { checkTasks } from './tasks';
import type { Store } from './types';

/**
 * Tổng quan cho tab Thống kê (bản 4.5): những gì người dùng ghi mỗi ngày
 * (buổi tập, calo, nhiệm vụ, nhóm cơ, học từ, hiện kim) thay vì chỉ dựa
 * vào cân tuần/InBody vốn thưa và hay trống.
 */
export type OverviewRange = 'week' | 'month';

export interface DayBar {
  key: string;
  /** Nhãn trục: 'T2'… cho tuần, số ngày cho tháng. */
  label: string;
  burn: number;
  /** Thâm hụt (tiêu hao − ăn), null nếu chưa nhập calo ăn. */
  deficit: number | null;
  kind: DayKind | 'future';
  ok: boolean | null;
}

/** Nhóm cơ cần cân bằng giữa các buổi. */
export const MUSCLE_GROUPS = [1, 2, 14, 15, 16, 3, 4] as const;

export interface MuscleStat {
  id: number;
  name: string;
  minutes: number;
  sessions: number;
  kcal: number;
}

export interface Overview {
  days: number;
  trained: number;
  rested: number;
  missed: number;
  burn: number;
  avgBurn: number;
  /** Ngày đã chốt nhiệm vụ và số ngày đạt. */
  reported: number;
  passed: number;
  /** Tỉ lệ hoàn thành từng nhiệm vụ trên các ngày đã chốt (0..1). */
  taskRates: { id: string; rate: number }[];
  avgDeficit: number | null;
  bars: DayBar[];
  /** Phút tập theo bài (chỉ bài có tập), nhiều nhất trước. */
  activities: MuscleStat[];
  /** Nhóm cơ chưa tập lần nào trong khoảng. */
  untrained: string[];
  streak: { current: number; best: number };
  /** Từ thuộc mới trong khoảng. */
  words: number;
  /** Hiện kim kiếm được trong khoảng. */
  hk: number;
}

const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export function overview(store: Store, todayKey: string, range: OverviewRange): Overview {
  const days = range === 'week' ? 7 : 30;
  const start = addDays(todayKey, -(days - 1));
  let trained = 0;
  let rested = 0;
  let missed = 0;
  let burn = 0;
  let reported = 0;
  let passed = 0;
  let defSum = 0;
  let defN = 0;
  const taskDone: Record<string, [number, number]> = {};
  const acts = new Map<number, MuscleStat>();
  const bars: DayBar[] = [];

  for (let i = 0; i < days; i++) {
    const key = addDays(start, i);
    const day = store.days[key];
    const kg = kgForDay(store, key);
    const kind = day ? dayKind(day) : 'none';
    if (kind === 'train') trained++;
    else if (kind === 'rest') rested++;
    else if (key < todayKey) missed++;
    const b = day ? Math.round(burnForDay(store, key, day)) : 0;
    burn += b;
    let deficit: number | null = null;
    if (day && day.eat > 0) {
      deficit = Math.round(out(day, kg, store.settings, baseKcalFor(store, key)) - day.eat);
      defSum += deficit;
      defN++;
    }
    if (day?.res != null) {
      reported++;
      if (day.res === 'ok') passed++;
      for (const t of checkTasks(day, kg, settingsFor(store, key), baseKcalFor(store, key))) {
        if (!t.applies) continue;
        const cur = taskDone[t.id] ?? [0, 0];
        taskDone[t.id] = [cur[0] + (t.done ? 1 : 0), cur[1] + 1];
      }
    }
    if (day && kind === 'train') {
      for (const s of day.ss) {
        if (s.a === 0 || s.min <= 0) continue;
        const a = activityById(s.a);
        if (!a) continue;
        const cur = acts.get(s.a) ?? { id: s.a, name: a.name, minutes: 0, sessions: 0, kcal: 0 };
        cur.minutes += s.min;
        cur.sessions += 1;
        cur.kcal += Math.round(sessionKcal(s, kg));
        acts.set(s.a, cur);
      }
    }
    const d = parseDateKey(key);
    bars.push({
      key,
      label: range === 'week' ? WD[d.getDay()] : String(d.getDate()),
      burn: b,
      deficit,
      kind: key > todayKey ? 'future' : kind,
      ok: day?.res == null ? null : day.res === 'ok',
    });
  }

  const startTs = parseDateKey(start).getTime();
  const words = Object.values(store.mastered).filter((ts) => ts >= startTs).length;
  const hk = Object.entries(store.hienKim?.earned ?? {})
    .filter(([k]) => k >= start && k <= todayKey)
    .reduce((s, [, v]) => s + v, 0);
  const st = streakOf(store, todayKey);

  return {
    days,
    trained,
    rested,
    missed,
    burn,
    avgBurn: Math.round(burn / days),
    reported,
    passed,
    taskRates: Object.entries(taskDone).map(([id, [d, n]]) => ({ id, rate: n ? d / n : 0 })),
    avgDeficit: defN ? Math.round(defSum / defN) : null,
    bars,
    activities: [...acts.values()].sort((a, b) => b.minutes - a.minutes),
    untrained: MUSCLE_GROUPS.filter((id) => !acts.has(id)).map((id) => activityById(id)?.name ?? ''),
    streak: { current: st.current, best: st.best },
    words,
    hk,
  };
}
