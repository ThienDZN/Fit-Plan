import type { ReadingProgress, ReadingTopic } from './types';

let cache: Promise<ReadingTopic[]> | null = null;

/** Nạp dữ liệu bài đọc theo kiểu lazy để bundle chính không phải mang ~100 KB JSON. */
export function loadReading(): Promise<ReadingTopic[]> {
  cache ??= import('../data/reading.json').then((m) => m.default as ReadingTopic[]);
  return cache;
}

/** Thời gian làm bài (giây): đọc 100 từ/phút + 1 phút mỗi câu + 5 phút dự phòng. */
export function timeLimitSec(t: ReadingTopic): number {
  return (Math.ceil(t.articleWords / 100 + t.questions.length) + 5) * 60;
}

export function scoreAnswers(t: ReadingTopic, answers: (number | null)[]): number {
  return t.questions.reduce((sum, q, i) => sum + +(answers[i] === q.answer), 0);
}

/** Số thứ tự (bắt đầu từ 1) của các câu trả lời sai. */
export function wrongNumbers(t: ReadingTopic, answers: (number | null)[]): number[] {
  return t.questions.flatMap((q, i) => (answers[i] === q.answer ? [] : [i + 1]));
}

export function nextProgress(
  prev: ReadingProgress | undefined,
  score: number,
  total: number,
  ts: number,
): ReadingProgress {
  return {
    passed: (prev?.passed ?? false) || score === total,
    best: Math.max(prev?.best ?? 0, score),
    last: score,
    total,
    attempts: (prev?.attempts ?? 0) + 1,
    ts,
  };
}

export function sortByLevel(topics: ReadingTopic[]): ReadingTopic[] {
  return [...topics].sort((a, b) => a.level - b.level);
}

/** Level đang mở: bài đầu tiên chưa pass, null nếu đã pass hết. */
export function currentTopic(
  topics: ReadingTopic[],
  progress: Record<string, ReadingProgress>,
): ReadingTopic | null {
  return sortByLevel(topics).find((t) => !progress[t.id]?.passed) ?? null;
}

export function formatClock(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function passedCount(progress: Record<string, ReadingProgress>, ids: string[]): number {
  return ids.filter((id) => progress[id]?.passed).length;
}
