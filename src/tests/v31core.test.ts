import { describe, expect, it } from 'vitest';
import { daysToEvolve, evolution, masteredLastWeek, MASCOT_STAGES } from '../core/mascot';
import { makeDrill } from '../core/quiz';
import {
  currentTopic,
  formatClock,
  nextProgress,
  scoreAnswers,
  timeLimitSec,
  wrongNumbers,
} from '../core/reading';
import { dayKind, lastWeekRecap, streakOf } from '../core/summary';
import type { Day, ReadingTopic, Store, VocabWord } from '../core/types';
import { emptyStore } from '../storage/storage';

const trained = (): Day => ({
  work: true,
  eat: 0,
  sugar: 0,
  oil: 'none',
  prot: 0,
  res: null,
  reason: '',
  ss: [{ a: 1, min: 60, lv: 1 }],
});
const rested = (): Day => ({ ...trained(), ss: [{ a: 0, min: 60, lv: 1 }] });

function withDays(days: Record<string, Day>): Store {
  return { ...emptyStore(), days };
}

describe('streak', () => {
  it('phân loại ngày tập / nghỉ / bỏ trống', () => {
    expect(dayKind(trained())).toBe('train');
    expect(dayKind(rested())).toBe('rest');
    expect(dayKind({ ...trained(), work: false })).toBe('none');
    expect(dayKind(undefined)).toBe('none');
  });

  it('hôm nay chưa chốt thì chuỗi tính tới hôm qua', () => {
    const s = withDays({
      '2026-11-06': trained(),
      '2026-11-07': trained(),
      '2026-11-08': trained(),
    });
    expect(streakOf(s, '2026-11-09')).toEqual({ current: 3, best: 3, next: 7 });
  });

  it('chuỗi đếm số ngày liên tiếp trên lịch: ngày nghỉ đã chốt cũng tính', () => {
    const s = withDays({
      '2026-11-01': trained(),
      '2026-11-02': trained(),
      '2026-11-03': rested(),
      '2026-11-04': rested(),
      '2026-11-05': rested(),
      '2026-11-06': trained(),
    });
    expect(streakOf(s, '2026-11-06')).toEqual({ current: 6, best: 6, next: 7 });
    expect(streakOf(s, '2026-11-04').current).toBe(4);
  });

  it('chỉ chốt nhiệm vụ ngày (chưa chốt buổi tập) cũng tính vào chuỗi', () => {
    const s = withDays({
      '2026-11-01': trained(),
      '2026-11-02': { ...trained(), work: false, res: 'fail' },
    });
    expect(streakOf(s, '2026-11-02').current).toBe(2);
  });

  it('ngày bỏ trống vẫn làm đứt chuỗi', () => {
    const s = withDays({
      '2026-11-01': trained(),
      '2026-11-02': trained(),
      '2026-11-04': trained(),
    });
    const r = streakOf(s, '2026-11-04');
    expect(r.current).toBe(1);
    expect(r.best).toBe(2);
  });

  it('tóm tắt tuần trước so với tuần trước nữa', () => {
    const s = withDays({ '2026-11-02': trained(), '2026-11-03': rested(), '2026-10-27': trained() });
    s.weights = { '2026-11-02': 77.5, '2026-10-26': 78 };
    const r = lastWeekRecap(s, '2026-11-10');
    expect(r.monday).toBe('2026-11-02');
    expect(r.trained).toBe(1);
    expect(r.rested).toBe(1);
    expect(r.missed).toBe(5);
    expect(r.trainedBefore).toBe(1);
    expect(r.weightDelta).toBe(-0.5);
  });
});

const topic: ReadingTopic = {
  id: 't1',
  level: 1,
  title: 'T',
  topic: 'X',
  date: '2026-11-06',
  source: 'https://example.com',
  articleWords: 437,
  vocab: [],
  questions: [
    { q: 'a', options: ['1', '2'], answer: 0 },
    { q: 'b', options: ['1', '2'], answer: 1 },
  ],
};

describe('reading', () => {
  it('thời gian = đọc 100 từ/phút + 1 phút/câu + 5 phút', () => {
    expect(timeLimitSec(topic)).toBe((Math.ceil(4.37 + 2) + 5) * 60);
  });

  it('chấm điểm và liệt kê câu sai', () => {
    expect(scoreAnswers(topic, [0, 0])).toBe(1);
    expect(wrongNumbers(topic, [0, 0])).toEqual([2]);
    expect(wrongNumbers(topic, [null, 1])).toEqual([1]);
  });

  it('pass một lần là giữ pass, kỷ lục lấy điểm cao nhất', () => {
    const a = nextProgress(undefined, 2, 2, 1);
    const b = nextProgress(a, 1, 2, 2);
    expect(b).toEqual({ passed: true, best: 2, last: 1, total: 2, attempts: 2, ts: 2 });
  });

  it('level hiện tại là bài đầu tiên chưa pass', () => {
    const t2 = { ...topic, id: 't2', level: 2 };
    expect(currentTopic([t2, topic], {})?.id).toBe('t1');
    expect(currentTopic([t2, topic], { t1: nextProgress(undefined, 2, 2, 0) })?.id).toBe('t2');
  });

  it('định dạng đồng hồ', () => {
    expect(formatClock(605)).toBe('10:05');
    expect(formatClock(-3)).toBe('0:00');
  });
});

describe('mascot', () => {
  it('đủ nguyên liệu mới được tiến hóa', () => {
    expect(evolution(0, 29).canEvolve).toBe(false);
    const e = evolution(0, 30);
    expect(e.canEvolve).toBe(true);
    expect(e.next?.name).toBe(MASCOT_STAGES[1].name);
    expect(evolution(7, 2000)).toMatchObject({ next: null, progress: 1, canEvolve: false });
  });

  it('dự báo ngày tiến hóa theo tốc độ 7 ngày qua', () => {
    const now = 10 * 24 * 3600 * 1000;
    expect(masteredLastWeek({ a: now - 1000, b: 0 }, now)).toBe(1);
    expect(daysToEvolve(14, 7)).toBe(14);
    expect(daysToEvolve(10, 0)).toBeNull();
  });
});

describe('makeDrill', () => {
  const words: VocabWord[] = ['alpha', 'beta', 'gamma', 'delta', 'epsilon'].map((en, i) => ({
    id: String(i),
    en,
    vi: `nghĩa ${i}`,
    addedAt: '2026-11-01',
    ts: i,
  }));

  it('cần ít nhất 4 từ', () => {
    expect(makeDrill(words.slice(0, 3), new Set())).toEqual([]);
  });

  it('ưu tiên từ chưa test đúng và xen kẽ hai dạng', () => {
    const qs = makeDrill(words, new Set(['alpha', 'beta']), 3, () => 0.5);
    expect(qs.map((q) => q.kind)).toEqual(['en2vi', 'vi2en', 'en2vi']);
    expect(qs.every((q) => !['alpha', 'beta'].includes(q.word.en))).toBe(true);
    expect(qs.every((q) => q.options.length === 4 && q.options.includes(q.answer))).toBe(true);
  });
});
