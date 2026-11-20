import { addDays, mondayOf } from './dates';
import type { ReadingTopic } from './types';

/**
 * The Hacker News theo tuần (bản 4.5): mỗi tuần chỉ 5 level, sang tuần mới
 * reset. Bộ 5 bài của tuần lấy từ tin mới nhất (tự cập nhật) nếu tải được,
 * không thì xoay vòng trong kho bài có sẵn.
 */
export const WEEK_LEVELS = 5;

/** Số thứ tự tuần (tuần bắt đầu thứ Hai) tính từ 05/01/1970. */
export function weekIndex(dateKey: string): number {
  const monday = mondayOf(dateKey);
  const [y, m, d] = monday.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1970, 0, 5)) / (7 * 864e5));
}

/** Đánh lại level 1..5 theo thứ tự trong tuần. */
export function relevel(topics: ReadingTopic[]): ReadingTopic[] {
  return topics.slice(0, WEEK_LEVELS).map((t, i) => ({ ...t, level: i + 1 }));
}

/** 5 bài của tuần lấy xoay vòng từ kho có sẵn (tất định theo tuần). */
export function fallbackWeek(pool: ReadingTopic[], dateKey: string): ReadingTopic[] {
  if (pool.length === 0) return [];
  const sorted = [...pool].sort((a, b) => a.level - b.level);
  const start = (weekIndex(dateKey) * WEEK_LEVELS) % sorted.length;
  const n = Math.min(WEEK_LEVELS, sorted.length);
  return relevel(Array.from({ length: n }, (_, i) => sorted[(start + i) % sorted.length]));
}

/**
 * Ghép bộ tuần mới với bộ đang dùng: level đã qua giữ nguyên chỗ, các chỗ
 * còn lại lấy bài mới (không trùng). Dùng khi tải được tin mới giữa tuần.
 */
export function mergeWeek(current: ReadingTopic[], fresh: ReadingTopic[], passed: string[]): ReadingTopic[] {
  const keep = new Set(passed);
  const used = new Set(current.filter((t) => keep.has(t.id)).map((t) => t.id));
  const queue = fresh.filter((t) => !used.has(t.id));
  const out: ReadingTopic[] = [];
  for (let i = 0; i < WEEK_LEVELS; i++) {
    const cur = current[i];
    if (cur && keep.has(cur.id)) out.push(cur);
    else {
      const next = queue.shift() ?? cur;
      if (next) out.push(next);
    }
  }
  return relevel(out);
}

/** Level đang mở trong tuần: bài đầu tiên chưa qua, null nếu đã qua cả 5. */
export function weekCurrent(topics: ReadingTopic[], passed: string[]): ReadingTopic | null {
  return topics.find((t) => !passed.includes(t.id)) ?? null;
}

/** Số ngày còn lại tới khi reset (thứ Hai tuần sau). */
export function daysToReset(dateKey: string): number {
  const next = addDays(mondayOf(dateKey), 7);
  const [y1, m1, d1] = dateKey.split('-').map(Number);
  const [y2, m2, d2] = next.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 864e5);
}
