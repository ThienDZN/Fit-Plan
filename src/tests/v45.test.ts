import { describe, expect, it } from 'vitest';
import { checkListen, checkSpell, duelSize, makeDuel, makeListen, makeSpell, spellable } from '../core/challenge';
import {
  claimDaily,
  duelReward,
  emptyHienKim,
  HK,
  migrateHienKim,
  multiplier,
  passWeekly,
  practiceReward,
  practiceStatus,
  recordPractice,
  skillCorrect,
  spend,
  startDuel,
} from '../core/hienkim';
import { evolution, MASCOT_STAGES } from '../core/mascot';
import { makeSentence, shortVi, slotOf } from '../core/sentences';
import type { ReadingTopic, VocabWord } from '../core/types';
import { daysToReset, fallbackWeek, mergeWeek, weekCurrent, weekIndex } from '../core/weekly';
import { migrate } from '../storage/storage';
import { domainOf } from '../data/security';

/** Nguồn ngẫu nhiên cố định để test tất định. */
function seeded(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const W = (en: string, vi: string, pos: string): VocabWord => ({ id: en, en, vi, pos, addedAt: '2026-11-20', ts: 1 });
const WORDS: VocabWord[] = [
  W('flaw', 'lỗ hổng, lỗi bảo mật', 'n'),
  W('patch', 'bản vá', 'n'),
  W('backup', 'bản sao lưu', 'n'),
  W('firmware', 'phần mềm nhúng', 'n'),
  W('restore', 'khôi phục', 'v'),
  W('upgrade', 'nâng cấp', 'v'),
  W('revoke', 'thu hồi (quyền, khoá)', 'v'),
  W('vulnerable', 'dễ bị tấn công', 'adj'),
  W('malicious', 'độc hại', 'adj'),
  W('attack chain', 'chuỗi tấn công', 'phrase'),
  W('at once', 'ngay lập tức', 'phrase'),
];

describe('hiện kim', () => {
  it('quà mỗi ngày chỉ nhận một lần', () => {
    const a = claimDaily(emptyHienKim(), '2026-11-20')!;
    expect(a.balance).toBe(HK.dailyFree);
    expect(claimDaily(a, '2026-11-20')).toBeNull();
    expect(claimDaily(a, '2026-11-21')!.balance).toBe(HK.dailyFree * 2);
  });

  it('không cho tiêu quá số dư (không âm)', () => {
    expect(spend({ ...emptyHienKim(), balance: 5 }, 10)).toBeNull();
    expect(startDuel({ ...emptyHienKim(), balance: HK.duelFee - 1 }, '2026-11-20')).toBeNull();
    const d = startDuel({ ...emptyHienKim(), balance: 20 }, '2026-11-20')!;
    expect(d.balance).toBe(20 - HK.duelFee);
    expect(d.duels['2026-11-20']).toBe(1);
  });

  it('mỗi level tuần +×0,5, tuần mới reset', () => {
    let hk = emptyHienKim();
    hk = passWeekly(hk, '2026-11-18', 'a');
    hk = passWeekly(hk, '2026-11-19', 'b');
    hk = passWeekly(hk, '2026-11-19', 'b');
    expect(multiplier(hk, '2026-11-20')).toBe(2);
    expect(multiplier(hk, '2026-11-23')).toBe(1);
  });

  it('Khiêu chiến thưởng ít hơn Thách đấu', () => {
    expect(practiceReward(5, 10, 1)).toBe(0); // < 60%
    expect(practiceReward(10, 10, 1)).toBe(4);
    expect(duelReward(16, 20, 1)).toBe(HK.duelReward); // đúng 80%
    expect(duelReward(16, 20, 1)).toBeGreaterThan(practiceReward(20, 20, 1));
    expect(duelReward(14, 20, 1)).toBe(0); // < 80%
    expect(duelReward(20, 20, 2)).toBe((HK.duelReward + HK.duelPerfectBonus) * 2);
  });

  it('Khiêu chiến 5 lượt/ngày, mở không giới hạn khi thuộc ≥ 5 từ mới hôm nay', () => {
    let hk = emptyHienKim();
    for (let i = 0; i < 5; i++) hk = recordPractice(hk, '2026-11-20', 1);
    expect(practiceStatus(hk, {}, '2026-11-20').canPlay).toBe(false);
    const today = new Date(2026, 10, 20, 9).getTime();
    const mastered = Object.fromEntries(['a', 'b', 'c', 'd', 'e'].map((w) => [w, today]));
    const st = practiceStatus(hk, mastered, '2026-11-20');
    expect(st.limit).toBeNull();
    expect(st.canPlay).toBe(true);
  });

  it('kỹ năng Dịch câu có trần mỗi ngày', () => {
    let hk = emptyHienKim();
    let total = 0;
    for (let i = 0; i < 30; i++) {
      const [next, n] = skillCorrect(hk, '2026-11-20');
      hk = next;
      total += n;
    }
    expect(total).toBe(HK.skillDailyCap);
  });

  it('dữ liệu cũ (schema 3) được thêm hiện kim mặc định', () => {
    const s = migrate({ schemaVersion: 3, days: {}, settings: {} });
    expect(s.hienKim.balance).toBe(0);
    expect(migrateHienKim({ balance: -5, weekly: { '2026-11-16': ['x', 3] } })).toMatchObject({
      balance: 0,
      weekly: { '2026-11-16': ['x'] },
    });
  });

  it('tiến hóa tính bằng hiện kim', () => {
    const cost = MASCOT_STAGES[1].cost;
    expect(evolution(0, cost - 1).canEvolve).toBe(false);
    expect(evolution(0, cost)).toMatchObject({ canEvolve: true, toNext: 0 });
  });
});

describe('ghép câu & Thách đấu', () => {
  it('nghĩa ngắn bỏ ngoặc, lấy nghĩa đầu', () => {
    expect(shortVi('thu hồi (quyền, khoá)')).toBe('thu hồi');
    expect(shortVi('lỗ hổng, lỗi bảo mật')).toBe('lỗ hổng');
  });

  it('cụm giới từ không ghép vào câu', () => {
    expect(slotOf(W('at once', '', 'phrase'))).toBeNull();
    expect(slotOf(W('attack chain', '', 'phrase'))).toBe('n');
  });

  it('câu dịch có 4 đáp án khác nhau, đúng 1', () => {
    const rand = seeded(7);
    for (let i = 0; i < 20; i++) {
      const q = makeSentence(WORDS, rand)!;
      expect(q).not.toBeNull();
      expect(new Set(q.options).size).toBe(4);
      expect(q.options).toContain(q.answer);
      expect(q.en).not.toMatch(/\{/);
    }
  });

  it('ô chữ: 14–22 ô, chứa đủ chữ của đáp án', () => {
    expect(spellable('attack chain')).toBe(true);
    expect(spellable('zero-day')).toBe(false);
    const q = makeSpell(WORDS[0], seeded(3));
    expect(q.tiles.length).toBeGreaterThanOrEqual(14);
    expect(q.tiles.length).toBeLessThanOrEqual(22);
    for (const ch of 'flaw') expect(q.tiles).toContain(ch);
    expect(checkSpell(q, ['f', 'l', 'a', 'w'])).toBe(true);
    expect(checkSpell(makeSpell(WORDS[9], seeded(3)), 'attackchain'.split(''))).toBe(true);
  });

  it('một lượt Thách đấu 15–20 câu, mỗi câu trắc nghiệm có đáp án trong lựa chọn', () => {
    expect(duelSize(8)).toBe(15);
    expect(duelSize(40)).toBe(20);
    const qs = makeDuel(WORDS, seeded(11));
    expect(qs.length).toBe(15);
    expect(new Set(qs.map((q) => q.kind)).size).toBeGreaterThanOrEqual(3);
    for (const q of qs) {
      if (q.kind === 'listen') expect(q.tiles).toEqual(expect.arrayContaining(q.answer));
      else if (q.kind !== 'spell') expect(q.options).toContain(q.answer);
    }
    expect(qs.some((q) => q.kind === 'listen')).toBe(true);
  });

  it('câu Nghe: ô từ đủ để ghép lại đúng câu', () => {
    const q = makeListen(WORDS, seeded(5))!;
    expect(q.tiles.length).toBeGreaterThanOrEqual(q.answer.length + 8);
    // Có từ nhiễu gần âm/biến thể (vd. the → a, system → systems).
    const extra = q.tiles.filter((t) => !q.answer.includes(t));
    expect(new Set(extra.map((t) => t.toLowerCase())).size).toBe(extra.length);
    expect(checkListen(q, q.answer)).toBe(true);
    expect(checkListen(q, [...q.answer].reverse())).toBe(false);
    expect(q.text).toMatch(/[.]$/);
  });

  it('nhận ra lĩnh vực bảo mật của từ', () => {
    expect(domainOf('backdoor', 'cửa hậu')?.id).toBe('malware');
    expect(domainOf('patch', 'bản vá')?.id).toBe('vuln');
    expect(domainOf('credentials', 'thông tin đăng nhập')?.id).toBe('identity');
  });
});

describe('The Hacker News theo tuần', () => {
  const T = (id: string, level: number) => ({ id, level }) as ReadingTopic;
  const pool = Array.from({ length: 10 }, (_, i) => T(`t${i + 1}`, i + 1));

  it('mỗi tuần 5 bài, tuần sau xoay sang bài khác', () => {
    const a = fallbackWeek(pool, '2026-11-18');
    const b = fallbackWeek(pool, '2026-11-25');
    expect(a.map((t) => t.level)).toEqual([1, 2, 3, 4, 5]);
    expect(a.map((t) => t.id)).not.toEqual(b.map((t) => t.id));
    expect(weekIndex('2026-11-22')).toBe(weekIndex('2026-11-16'));
  });

  it('tin mới thay level chưa qua, giữ level đã qua', () => {
    const cur = fallbackWeek(pool, '2026-11-18');
    const fresh = ['n1', 'n2', 'n3', 'n4', 'n5'].map((id) => T(id, 0));
    const merged = mergeWeek(cur, fresh, [cur[0].id]);
    expect(merged[0].id).toBe(cur[0].id);
    expect(merged.slice(1).map((t) => t.id)).toEqual(['n1', 'n2', 'n3', 'n4']);
    expect(weekCurrent(merged, [cur[0].id])?.id).toBe('n1');
  });

  it('đếm ngày tới reset', () => {
    expect(daysToReset('2026-11-22')).toBe(1); // Chủ nhật
    expect(daysToReset('2026-11-16')).toBe(7); // thứ Hai
  });
});

describe('Thống kê tổng quan', () => {
  it('đếm ngày tập, nhóm cơ chưa tập và bài tay riêng', async () => {
    const { overview } = await import('../core/overview');
    const { emptyStore } = await import('../storage/storage');
    const s = emptyStore();
    const day = (a: number) => ({
      work: true, eat: 0, sugar: 0, oil: 'none' as const, prot: 0, res: null, reason: '',
      ss: [{ a, min: 45, lv: 2 as const }],
    });
    s.days['2026-11-18'] = day(15); // Tay trước
    s.days['2026-11-19'] = day(1); // Ngực
    const o = overview(s, '2026-11-20', 'week');
    expect(o.trained).toBe(2);
    expect(o.bars).toHaveLength(7);
    expect(o.activities.map((a) => a.name)).toEqual(['Tay trước', 'Ngực']);
    expect(o.untrained).toContain('Tay sau');
    expect(o.untrained).not.toContain('Tay trước');
    expect(o.burn).toBeGreaterThan(0);
  });
});
