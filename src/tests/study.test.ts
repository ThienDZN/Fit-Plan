import { describe, expect, it } from 'vitest';
import { HK, emptyHienKim, readingDoneReward, recordReadingDone, migrateHienKim } from '../core/hienkim';
import { GENERIC_SLOTS, STUDY_ID_BASE, STUDY_SLOTS, dueWords, isStudyId, planStudyNotes, wordLine } from '../core/studyReminder';
import type { VocabWord } from '../core/types';

const w = (en: string, vi: string, ts: number): VocabWord => ({ id: en, en, vi, addedAt: '2026-12-01', ts });
const WORDS = [w('negotiate', 'thương lượng', 3), w('invoice', 'hoá đơn', 2), w('deadline', 'hạn chót', 1)];

describe('thưởng hiện kim sau mỗi bài đọc', () => {
  it('cố định mỗi bài, có trần mỗi ngày, sang ngày mới thưởng lại', () => {
    let hk = emptyHienKim();
    for (let i = 0; i < HK.readingDailyCap; i++) {
      expect(readingDoneReward(hk, '2026-12-02')).toBe(HK.readingDone);
      hk = recordReadingDone(hk, '2026-12-02');
    }
    expect(hk.balance).toBe(HK.readingDone * HK.readingDailyCap);
    expect(readingDoneReward(hk, '2026-12-02')).toBe(0);
    expect(recordReadingDone(hk, '2026-12-02')).toBe(hk);
    expect(readingDoneReward(hk, '2026-12-03')).toBe(HK.readingDone);
    expect(hk.earned['2026-12-02']).toBe(hk.balance);
  });

  it('dữ liệu cũ không có reads vẫn chạy, và migrate giữ được reads', () => {
    const old = { ...emptyHienKim() } as Partial<ReturnType<typeof emptyHienKim>>;
    delete old.reads;
    expect(readingDoneReward(old as ReturnType<typeof emptyHienKim>, '2026-12-02')).toBe(HK.readingDone);
    const m = migrateHienKim({ balance: 5, reads: { '2026-12-02': 3, bad: 9 } });
    expect(m.reads).toEqual({ '2026-12-02': 3 });
  });
});

describe('nhắc ôn TOEIC', () => {
  it('id thông báo ôn nằm riêng khoảng, không đụng nhắc tập', () => {
    expect(isStudyId(STUDY_ID_BASE + 1)).toBe(true);
    expect(isStudyId(2e7 + 20261109)).toBe(false);
  });

  it('từ chưa thuộc (mới nhất) đứng trước từ đã thuộc', () => {
    const list = dueWords(WORDS, { invoice: 100 });
    expect(list.map((x) => x.en)).toEqual(['negotiate', 'deadline', 'invoice']);
  });

  it('mỗi ngày đủ các khung giờ, 7 ngày, quay vòng khi ít từ; không có từ thì rỗng', () => {
    const notes = planStudyNotes({ toeicWords: WORDS, mastered: {} }, 7);
    expect(notes).toHaveLength(7 * STUDY_SLOTS.length);
    expect(new Set(notes.map((n) => n.body)).size).toBeGreaterThan(3);
    expect(planStudyNotes({ toeicWords: [], mastered: {} })).toEqual([]);
  });

  it('câu nhắc có từ và nghĩa; có 2 khung giờ lặp chung cách xa khung cụ thể', () => {
    for (let v = 0; v < 3; v++) {
      const line = wordLine(WORDS[0], v);
      expect(line).toContain('negotiate');
      expect(line).toContain('thương lượng');
    }
    const minutes = (s: { hour: number; minute: number }) => s.hour * 60 + s.minute;
    for (const g of GENERIC_SLOTS) for (const s of STUDY_SLOTS) expect(Math.abs(minutes(g) - minutes(s))).toBeGreaterThanOrEqual(60);
  });
});
