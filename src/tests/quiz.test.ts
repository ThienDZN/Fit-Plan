import { describe, expect, it } from 'vitest';
import {
  checkArrange,
  makeQuestion,
  makeQuiz,
  piecesOf,
  shuffle,
  type ChoiceQuestion,
} from '../core/quiz';
import type { VocabWord } from '../core/types';
import { TOEIC_LIBRARY, libraryWords } from '../data/toeic';

/** Nguồn ngẫu nhiên cố định để kết quả tất định. */
function seeded(seed = 1) {
  let n = seed;
  return () => {
    n = (n * 9301 + 49297) % 233280;
    return n / 233280;
  };
}

const word = (en: string, vi: string, extra: Partial<VocabWord> = {}): VocabWord => ({
  id: `id-${en}`,
  en,
  vi,
  addedAt: '2026-11-01',
  ts: 1,
  ...extra,
});

const pool: VocabWord[] = [
  word('schedule', 'lịch trình', { skill: 'listening' }),
  word('invoice', 'hoá đơn', { skill: 'listening' }),
  word('delivery', 'giao hàng', { skill: 'listening' }),
  word('contract', 'hợp đồng', { skill: 'reading' }),
  word('budget', 'ngân sách', { skill: 'reading' }),
  word('revenue', 'doanh thu', { skill: 'reading' }),
];

describe('TOEIC_LIBRARY', () => {
  it('có đúng 100 từ', () => {
    expect(TOEIC_LIBRARY).toHaveLength(100);
  });

  it('chia đều 50 nghe / 50 đọc', () => {
    const l = TOEIC_LIBRARY.filter((e) => e.skill === 'listening').length;
    const r = TOEIC_LIBRARY.filter((e) => e.skill === 'reading').length;
    expect(l).toBe(50);
    expect(r).toBe(50);
  });

  it('không có từ tiếng Anh trùng nhau', () => {
    const seen = TOEIC_LIBRARY.map((e) => e.en.toLowerCase());
    expect(new Set(seen).size).toBe(seen.length);
  });

  it('mọi từ đều có phiên âm trong dấu /.../', () => {
    for (const e of TOEIC_LIBRARY) {
      expect(e.ipa.startsWith('/')).toBe(true);
      expect(e.ipa.endsWith('/')).toBe(true);
      expect(e.ipa.length).toBeGreaterThan(2);
    }
  });

  it('mọi từ đều có nghĩa tiếng Việt và từ loại', () => {
    for (const e of TOEIC_LIBRARY) {
      expect(e.vi.trim().length).toBeGreaterThan(0);
      expect(e.pos.trim().length).toBeGreaterThan(0);
    }
  });

  it('libraryWords chuyển đủ trường', () => {
    const words = libraryWords();
    expect(words).toHaveLength(100);
    expect(words[0].ipa).toBeTruthy();
    expect(words[0].skill).toBe('listening');
    expect(new Set(words.map((w) => w.id)).size).toBe(100);
  });
});

describe('shuffle', () => {
  it('giữ nguyên phần tử, không sửa mảng gốc', () => {
    const a = [1, 2, 3, 4, 5];
    const b = shuffle(a, seeded());
    expect([...b].sort()).toEqual([1, 2, 3, 4, 5]);
    expect(a).toEqual([1, 2, 3, 4, 5]);
  });

  it('không làm rỗng mảng nhỏ', () => {
    expect(shuffle([], seeded())).toEqual([]);
    expect(shuffle([7], seeded())).toEqual([7]);
  });
});

describe('piecesOf', () => {
  it('tách cụm nhiều từ theo khoảng trắng', () => {
    const p = piecesOf('in charge of', seeded());
    expect([...p].sort()).toEqual(['charge', 'in', 'of']);
  });

  it('các mảnh chứa đúng ký tự của từ gốc', () => {
    // bank bị trộn nên không so thứ tự, chỉ so tập ký tự
    for (const w of ['schedule', 'invoice', 'budget', 'endure']) {
      const p = piecesOf(w, seeded());
      // so tập ký tự: ghép mảnh lại rồi mới sắp xếp từng ký tự
      expect([...p.join('')].sort().join('')).toBe([...w].sort().join(''));
    }
  });

  it('mảnh đã bị trộn, không giữ nguyên thứ tự gốc', () => {
    const p = piecesOf('contract', seeded());
    expect(p.join('')).not.toBe('contract');
  });

  it('từ ngắn vẫn tách được ít nhất 2 mảnh', () => {
    expect(piecesOf('cat', seeded()).length).toBeGreaterThanOrEqual(2);
  });
});

describe('makeQuestion', () => {
  it('lật thẻ chỉ cần từ', () => {
    const q = makeQuestion('flip', pool[0], pool, seeded());
    expect(q.kind).toBe('flip');
    expect(q.word.en).toBe('schedule');
  });

  it('ghi nghĩa trả về 4 lựa chọn có đáp án đúng', () => {
    const q = makeQuestion('en2vi', pool[0], pool, seeded()) as ChoiceQuestion;
    expect(q.options).toHaveLength(4);
    expect(q.options).toContain(q.answer);
    expect(q.answer).toBe('lịch trình');
    expect(q.prompt).toBe('schedule');
    expect(new Set(q.options).size).toBe(4);
  });

  it('ghi từ: đề là nghĩa, đáp án là từ tiếng Anh', () => {
    const q = makeQuestion('vi2en', pool[3], pool, seeded()) as ChoiceQuestion;
    expect(q.prompt).toBe('hợp đồng');
    expect(q.answer).toBe('contract');
    expect(q.options).toHaveLength(4);
    expect(q.options).toContain('contract');
  });

  it('phương án nhiễu ưu tiên cùng kỹ năng khi đủ từ', () => {
    // thư viện đủ 50 từ mỗi kỹ năng nên chắc chắn lấy được 3 từ cùng nhóm
    const all = libraryWords();
    const target = all.find((w) => w.skill === 'listening' && w.en === 'schedule')!;
    const q = makeQuestion('en2vi', target, all, seeded()) as ChoiceQuestion;
    const wrongOptions = q.options.filter((o) => o !== q.answer);
    const listeningVi = new Set(
      all.filter((w) => w.skill === 'listening').map((w) => w.vi),
    );
    expect(wrongOptions.every((o) => listeningVi.has(o))).toBe(true);
  });

  it('thiếu từ cùng kỹ năng thì lấy bù từ nhóm khác', () => {
    // pool chỉ có 2 từ Nghe khác -> phải mượn nhóm Đọc cho đủ 4 lựa chọn
    const q = makeQuestion('en2vi', pool[0], pool, seeded()) as ChoiceQuestion;
    expect(q.options).toHaveLength(4);
    expect(q.options).toContain(q.answer);
  });

  it('sắp xếp giữ đáp án là chuỗi gốc, bank đã trộn', () => {
    const q = makeQuestion('arrange', pool[3], pool, seeded());
    if (q.kind !== 'arrange') throw new Error('sai kiểu');
    expect(q.answer).toBe('contract');
    expect([...q.pieces.join('')].sort().join('')).toBe([...'contract'].sort().join(''));
  });

  it('không sinh phương án trùng khi pool nhỏ', () => {
    const small = [word('a', 'nghĩa a'), word('b', 'nghĩa b')];
    const q = makeQuestion('en2vi', small[0], small, seeded()) as ChoiceQuestion;
    expect(new Set(q.options).size).toBe(q.options.length);
  });
});

describe('makeQuiz', () => {
  it('sinh đúng số câu, không lặp từ', () => {
    const qs = makeQuiz(pool, 'en2vi', 4, seeded());
    expect(qs).toHaveLength(4);
    const ens = qs.map((q) => q.word.en);
    expect(new Set(ens).size).toBe(4);
  });

  it('không vượt quá số từ có sẵn', () => {
    expect(makeQuiz(pool, 'flip', 50, seeded())).toHaveLength(6);
  });

  it('danh sách rỗng thì trả về rỗng', () => {
    expect(makeQuiz([], 'flip', 10, seeded())).toEqual([]);
  });
});

describe('checkArrange', () => {
  it('đúng khi ghép đúng thứ tự', () => {
    expect(checkArrange(['con', 'tract'], 'contract')).toBe(true);
  });

  it('sai khi sai thứ tự', () => {
    expect(checkArrange(['tract', 'con'], 'contract')).toBe(false);
  });

  it('bỏ qua khoảng trắng và hoa thường', () => {
    expect(checkArrange(['in', 'charge', 'of'], 'In charge of')).toBe(true);
  });
});
