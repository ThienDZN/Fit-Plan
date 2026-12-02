import { mondayOf } from './dates';
import type { HienKimState } from './types';

/**
 * Hiện kim không gian — luật kiếm/tiêu (bản 4.5).
 *
 * - Quà mỗi ngày: +10, để số dư không bao giờ cạn hẳn.
 * - Khiêu chiến: dễ, tự chọn số câu; thưởng ít (0,4/câu đúng × hệ số), cần đúng ≥ 60%.
 *   Mỗi ngày chơi tối đa 5 lượt, trừ khi hôm nay đã thuộc thêm ≥ 5 từ mới.
 * - Thách đấu: tốn vé vào cửa; đúng ≥ 80% mới có thưởng lớn (× hệ số).
 * - Kỹ năng Dịch câu (Nhãn Thần Lv6): mỗi câu đúng +1, tối đa 15/ngày.
 * - Mỗi level The Hacker News qua trong tuần: hệ số +0,5 (tuần mới reset).
 * - Làm xong MỖI bài (đọc hoặc Khiêu chiến) đều nhận một lượng cố định, dù điểm cao hay thấp:
 *   bài đọc +8 (tối đa 5 bài/ngày), mỗi lượt Khiêu chiến +3 (cộng thêm thưởng đúng câu).
 *
 * Mọi hàm thuần: nhận state cũ, trả state mới (hoặc null nếu không làm được).
 */
export const HK = {
  dailyFree: 10,
  practicePerCorrect: 0.4,
  practicePass: 0.6,
  practiceLimit: 5,
  newWordsUnlock: 5,
  duelFee: 15,
  duelReward: 40,
  duelPerfectBonus: 10,
  duelPass: 0.8,
  /** Thách đấu cần ít nhất chừng này từ đã thuộc để đủ câu hỏi. */
  duelMinWords: 8,
  skillPerCorrect: 1,
  skillDailyCap: 15,
  /** Làm xong một bài đọc The Hacker News (bất kể điểm). */
  readingDone: 8,
  readingDailyCap: 5,
  /** Làm xong một lượt Khiêu chiến (bất kể điểm), cộng vào thưởng đúng câu. */
  practiceDone: 3,
  levelBonus: 0.5,
  weeklyLevels: 5,
  practiceCounts: [5, 10, 15, 20] as const,
} as const;

export function emptyHienKim(): HienKimState {
  return { balance: 0, freeDay: '', plays: {}, duels: {}, earned: {}, skill: {}, reads: {}, weekly: {} };
}

const add = (rec: Record<string, number>, key: string, n: number) => ({ ...rec, [key]: (rec[key] ?? 0) + n });

/** Cộng hiện kim (ghi vào thống kê ngày). */
export function earn(hk: HienKimState, today: string, amount: number): HienKimState {
  const n = Math.max(0, Math.round(amount));
  if (n === 0) return hk;
  return { ...hk, balance: hk.balance + n, earned: add(hk.earned, today, n) };
}

/** Tiêu hiện kim; null nếu không đủ (số dư không bao giờ âm). */
export function spend(hk: HienKimState, amount: number): HienKimState | null {
  const n = Math.max(0, Math.round(amount));
  if (hk.balance < n) return null;
  return { ...hk, balance: hk.balance - n };
}

/** Nhận quà mỗi ngày; null nếu hôm nay đã nhận. */
export function claimDaily(hk: HienKimState, today: string): HienKimState | null {
  if (hk.freeDay === today) return null;
  return { ...earn(hk, today, HK.dailyFree), freeDay: today };
}

/** Số level The Hacker News đã qua trong tuần chứa `dateKey`. */
export function weeklyPassed(hk: HienKimState, dateKey: string): number {
  return Math.min(HK.weeklyLevels, hk.weekly[mondayOf(dateKey)]?.length ?? 0);
}

/** Hệ số nhân hiện kim: 1 + 0,5 × số level đã qua trong tuần (tối đa ×3,5). */
export function multiplier(hk: HienKimState, dateKey: string): number {
  return 1 + HK.levelBonus * weeklyPassed(hk, dateKey);
}

/** Ghi nhận qua một level trong tuần (không trùng). */
export function passWeekly(hk: HienKimState, dateKey: string, topicId: string): HienKimState {
  const week = mondayOf(dateKey);
  const list = hk.weekly[week] ?? [];
  if (list.includes(topicId)) return hk;
  // Chỉ giữ 8 tuần gần nhất cho gọn.
  const weeks = Object.keys(hk.weekly).sort().slice(-7);
  const kept = Object.fromEntries(weeks.map((w) => [w, hk.weekly[w]]));
  return { ...hk, weekly: { ...kept, [week]: [...list, topicId] } };
}

/** Số từ thuộc mới trong ngày `dateKey` (theo giờ máy). */
export function newWordsOn(mastered: Record<string, number>, dateKey: string): number {
  return Object.values(mastered).filter((ts) => localKey(ts) === dateKey).length;
}

function localKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export interface PracticeStatus {
  played: number;
  /** null = không giới hạn (đã thuộc đủ 5 từ mới hôm nay). */
  limit: number | null;
  canPlay: boolean;
  newWords: number;
}

/** Còn được Khiêu chiến hôm nay không. */
export function practiceStatus(
  hk: HienKimState,
  mastered: Record<string, number>,
  today: string,
): PracticeStatus {
  const played = hk.plays[today] ?? 0;
  const newWords = newWordsOn(mastered, today);
  const limit = newWords >= HK.newWordsUnlock ? null : HK.practiceLimit;
  return { played, limit, canPlay: limit == null || played < limit, newWords };
}

/** Thưởng Khiêu chiến: 0,4/câu đúng × hệ số, cần đúng ≥ 60%. */
export function practiceReward(correct: number, total: number, mult: number): number {
  if (total <= 0 || correct / total < HK.practicePass) return 0;
  return Math.max(1, Math.round(correct * HK.practicePerCorrect * mult));
}

/** Ghi một lượt Khiêu chiến (đã chơi xong). */
export function recordPractice(hk: HienKimState, today: string, reward: number): HienKimState {
  return earn({ ...hk, plays: add(hk.plays, today, 1) }, today, reward);
}

/** Vào Thách đấu: trừ vé; null nếu không đủ hiện kim. */
export function startDuel(hk: HienKimState, today: string): HienKimState | null {
  const paid = spend(hk, HK.duelFee);
  return paid ? { ...paid, duels: add(paid.duels, today, 1) } : null;
}

/** Thưởng Thách đấu: đúng ≥ 80% mới có, đúng hết được thêm thưởng. */
export function duelReward(correct: number, total: number, mult: number): number {
  if (total <= 0 || correct / total < HK.duelPass) return 0;
  const bonus = correct === total ? HK.duelPerfectBonus : 0;
  return Math.round((HK.duelReward + bonus) * mult);
}

/** Thưởng hoàn thành một bài đọc hôm nay: cố định, 0 nếu đã đủ trần ngày. */
export function readingDoneReward(hk: HienKimState, today: string): number {
  return (hk.reads?.[today] ?? 0) < HK.readingDailyCap ? HK.readingDone : 0;
}

/** Ghi nhận một bài đọc đã làm xong và cộng thưởng cố định. */
export function recordReadingDone(hk: HienKimState, today: string): HienKimState {
  const r = readingDoneReward(hk, today);
  if (r === 0) return hk;
  return { ...earn(hk, today, r), reads: add(hk.reads ?? {}, today, 1) };
}

/** Thưởng một câu đúng của kỹ năng Dịch câu; trả về [state, số nhận được]. */
export function skillCorrect(hk: HienKimState, today: string): [HienKimState, number] {
  const got = hk.skill[today] ?? 0;
  const n = Math.min(HK.skillPerCorrect, Math.max(0, HK.skillDailyCap - got));
  if (n === 0) return [hk, 0];
  return [{ ...earn(hk, today, n), skill: add(hk.skill, today, n) }, n];
}

/** Hiện kim kiếm được trong 7 ngày gần nhất tính tới `today`. */
export function earnedLastWeek(hk: HienKimState, today: string): number {
  const from = new Date(`${today}T00:00:00`);
  from.setDate(from.getDate() - 6);
  const fromKey = localKey(from.getTime());
  return Object.entries(hk.earned)
    .filter(([k]) => k >= fromKey && k <= today)
    .reduce((s, [, v]) => s + v, 0);
}

/** Đọc state từ dữ liệu cũ/nhập ngoài, bỏ qua trường hỏng. */
export function migrateHienKim(raw: unknown): HienKimState {
  const base = emptyHienKim();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<HienKimState>;
  const nums = (v: unknown): Record<string, number> => {
    const out: Record<string, number> = {};
    if (v && typeof v === 'object') {
      for (const [k, n] of Object.entries(v)) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof n === 'number' && n > 0) out[k] = Math.floor(n);
      }
    }
    return out;
  };
  const weekly: Record<string, string[]> = {};
  if (r.weekly && typeof r.weekly === 'object') {
    for (const [k, v] of Object.entries(r.weekly)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && Array.isArray(v)) weekly[k] = v.filter((x) => typeof x === 'string');
    }
  }
  return {
    balance: typeof r.balance === 'number' && r.balance > 0 ? Math.floor(r.balance) : 0,
    freeDay: typeof r.freeDay === 'string' ? r.freeDay : '',
    plays: nums(r.plays),
    duels: nums(r.duels),
    earned: nums(r.earned),
    skill: nums(r.skill),
    reads: nums(r.reads),
    weekly,
  };
}
