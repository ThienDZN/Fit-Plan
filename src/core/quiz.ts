import type { VocabWord } from './types';

/**
 * Sinh câu hỏi cho bốn dạng bài ôn từ vựng:
 *  - flip: lật thẻ (xem từ, tự nhớ nghĩa)
 *  - en2vi: cho từ tiếng Anh, chọn nghĩa tiếng Việt
 *  - vi2en: cho nghĩa tiếng Việt, chọn từ tiếng Anh
 *  - arrange: xếp các mảnh thành câu/từ đúng
 *
 * Toàn bộ hàm ở đây thuần (không phụ thuộc UI), nhận `rand` để test
 * được kết quả tất định.
 */

export type QuizKind = 'flip' | 'en2vi' | 'vi2en' | 'arrange';

export interface FlipCard {
  kind: 'flip';
  word: VocabWord;
}

export interface ChoiceQuestion {
  kind: 'en2vi' | 'vi2en';
  word: VocabWord;
  /** Câu hỏi hiển thị. */
  prompt: string;
  /** 4 lựa chọn, đã trộn. */
  options: string[];
  /** Đáp án đúng. */
  answer: string;
}

export interface ArrangeQuestion {
  kind: 'arrange';
  word: VocabWord;
  /** Các mảnh đã trộn, ví dụ ['rr', 'a', 'nge'] cho 'arrange'. */
  pieces: string[];
  /** Đáp án đúng (chuỗi gốc). */
  answer: string;
}

export type Question = FlipCard | ChoiceQuestion | ArrangeQuestion;

/** Nguồn ngẫu nhiên, mặc định Math.random; test truyền vào bản cố định. */
export type Rand = () => number;

/** Trộn mảng (Fisher–Yates) mà không sửa mảng gốc. */
export function shuffle<T>(arr: T[], rand: Rand = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Chọn các từ sai để làm phương án nhiễu.
 * Ưu tiên cùng kỹ năng để câu hỏi không quá dễ đoán.
 */
function distractors(target: VocabWord, pool: VocabWord[], n: number, rand: Rand): VocabWord[] {
  const others = pool.filter((w) => w.id !== target.id);
  const sameSkill = others.filter((w) => w.skill && w.skill === target.skill);
  const source = sameSkill.length >= n ? sameSkill : others;
  return shuffle(source, rand).slice(0, n);
}

/**
 * Tách từ thành các mảnh để xếp lại.
 *
 * Từ nhiều từ ("in charge of") tách theo khoảng trắng.
 * Từ đơn dài tách thành 2–3 mảnh theo cụm chữ cái, giữ nguyên thứ tự
 * ký tự khi ghép lại.
 */
export function piecesOf(text: string, rand: Rand = Math.random): string[] {
  const clean = text.trim();
  if (clean.includes(' ')) {
    const parts = clean.split(/\s+/);
    // nếu chỉ 2 từ thì cắt thêm cho có nhiều mảnh hơn
    if (parts.length >= 3) return shuffle(parts, rand);
    const out: string[] = [];
    for (const p of parts) out.push(...splitWord(p, rand));
    return shuffle(out, rand);
  }
  return shuffle(splitWord(clean, rand), rand);
}

/** Cắt một từ đơn thành 2–3 mảnh liền nhau. */
function splitWord(w: string, rand: Rand): string[] {
  if (w.length <= 4) {
    // từ ngắn: cắt đôi
    const cut = Math.max(1, Math.floor(w.length / 2));
    return [w.slice(0, cut), w.slice(cut)];
  }
  const cut1 = Math.max(1, Math.floor(w.length / 3 + rand() * (w.length / 4)));
  const cut2 = Math.min(w.length - 1, cut1 + Math.max(1, Math.floor(w.length / 3)));
  return [w.slice(0, cut1), w.slice(cut1, cut2), w.slice(cut2)];
}

/**
 * Sinh một câu hỏi cho `word`.
 *
 * @param kind Dạng bài.
 * @param word Từ cần hỏi.
 * @param pool Toàn bộ từ, dùng làm phương án nhiễu.
 * @param rand Nguồn ngẫu nhiên.
 */
export function makeQuestion(
  kind: QuizKind,
  word: VocabWord,
  pool: VocabWord[],
  rand: Rand = Math.random,
): Question {
  if (kind === 'flip') return { kind: 'flip', word };

  if (kind === 'arrange') {
    return {
      kind: 'arrange',
      word,
      pieces: piecesOf(word.en, rand),
      answer: word.en.trim(),
    };
  }

  const wrong = distractors(word, pool, 3, rand);
  if (kind === 'en2vi') {
    return {
      kind: 'en2vi',
      word,
      prompt: word.en,
      options: shuffle([word.vi, ...wrong.map((w) => w.vi)], rand),
      answer: word.vi,
    };
  }
  return {
    kind: 'vi2en',
    word,
    prompt: word.vi,
    options: shuffle([word.en, ...wrong.map((w) => w.en)], rand),
    answer: word.en,
  };
}

/**
 * Sinh cả bộ câu hỏi cho một lượt ôn.
 *
 * @param words Danh sách từ nguồn.
 * @param kind Dạng bài.
 * @param count Số câu muốn có.
 * @param rand Nguồn ngẫu nhiên.
 */
export function makeQuiz(
  words: VocabWord[],
  kind: QuizKind,
  count = 10,
  rand: Rand = Math.random,
): Question[] {
  if (words.length === 0) return [];
  const picked = shuffle(words, rand).slice(0, Math.min(count, words.length));
  return picked.map((w) => makeQuestion(kind, w, words, rand));
}

/** Kiểm tra câu trả lời xếp chữ. */
export function checkArrange(picked: string[], answer: string): boolean {
  return picked.join('').toLowerCase() === answer.replace(/\s+/g, '').toLowerCase();
}

/**
 * Bộ câu cho "Ôn nhanh": ưu tiên từ chưa test đúng, xen kẽ hai dạng
 * nhìn từ chọn nghĩa / nhìn nghĩa chọn từ. Cần ít nhất 4 từ để đủ 4 đáp án.
 */
export function makeDrill(
  words: VocabWord[],
  mastered: Set<string>,
  count = 10,
  rand: Rand = Math.random,
): ChoiceQuestion[] {
  if (words.length < 4) return [];
  const fresh = shuffle(
    words.filter((w) => !mastered.has(w.en.toLowerCase())),
    rand,
  );
  const known = shuffle(
    words.filter((w) => mastered.has(w.en.toLowerCase())),
    rand,
  );
  return [...fresh, ...known]
    .slice(0, Math.min(count, words.length))
    .map((w, i) => makeQuestion(i % 2 === 0 ? 'en2vi' : 'vi2en', w, words, rand) as ChoiceQuestion);
}
