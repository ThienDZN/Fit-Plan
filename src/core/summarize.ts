/**
 * Rút ý chính của bài báo dài (không cần AI, chạy trên máy).
 *
 * Cách làm (tóm tắt trích đoạn): chấm điểm từng câu theo tần suất từ quan trọng trong
 * bài, vị trí (câu mở đầu đoạn và đoạn đầu bài quan trọng hơn), có số liệu/tên riêng/mã
 * CVE; lấy vài câu điểm cao nhất rồi xếp lại đúng thứ tự trong bài. Hàm thuần để test.
 */

export interface Para {
  tag: 'p' | 'h' | 'li';
  text: string;
}

export interface KeyPoint {
  /** Câu gốc trong bài. */
  text: string;
  /** Chỉ số đoạn chứa câu. */
  para: number;
}

export interface Summary {
  points: KeyPoint[];
  /** Số từ của phần tóm tắt. */
  words: number;
}

const STOP = new Set(
  (
    'that this with from have been were will would could should their there which about after before into over under ' +
    'also more most other some such than then them they what when where while whose your said says just like only ' +
    'very much many each both being does done during because between through against within without these those ' +
    'according however while still even well may might must can its it’s the and for are but not you all any ' +
    'was has had his her who how why our out off per via new use used using one two'
  ).split(' '),
);

/** Từ "mở đầu" câu thường là dẫn dắt, ít mang ý chính. */
const WEAK_START = /^(however|meanwhile|additionally|also|furthermore|moreover|notably|in addition|for example|as a result|that said|read more|follow us|share|subscribe)\b/i;

export const wordCount = (s: string): number => (s.trim() ? s.trim().split(/\s+/).length : 0);

/** Tách đoạn thành câu (giữ dấu chấm cuối câu). */
export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"“(])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const tokens = (s: string): string[] =>
  (s.toLowerCase().match(/[a-z][a-z0-9-]{3,}/g) ?? []).filter((w) => !STOP.has(w));

/** Câu có số liệu, mã CVE hoặc tên riêng (ngoài chữ đầu câu) thường chứa thông tin cụ thể. */
function hasFacts(s: string): boolean {
  return /\bCVE-\d{4}-\d+\b|\d/.test(s) || /(?<=[a-z,]\s)[A-Z][a-zA-Z]{2,}/.test(s);
}

interface Cand {
  text: string;
  para: number;
  idxInPara: number;
  score: number;
}

/** Chọn `k` câu quan trọng nhất theo thứ tự xuất hiện. */
export function summarize(paragraphs: Para[], maxPoints?: number): Summary {
  const cands: Cand[] = [];
  const freq = new Map<string, number>();
  let firstBody = -1;
  paragraphs.forEach((p, pi) => {
    if (p.tag === 'h') return;
    if (firstBody < 0) firstBody = pi;
    for (const w of tokens(p.text)) freq.set(w, (freq.get(w) ?? 0) + 1);
  });

  paragraphs.forEach((p, pi) => {
    if (p.tag === 'h') return;
    splitSentences(p.text).forEach((s, si) => {
      if (s.length < 45 || s.length > 330) return;
      if (WEAK_START.test(s) || /^["“]/.test(s) === false && /\b(said|told|stated)\b/i.test(s) && s.length < 90) return;
      const ws = tokens(s);
      if (ws.length < 4) return;
      let score = ws.reduce((sum, w) => sum + (freq.get(w) ?? 0), 0) / Math.sqrt(ws.length);
      if (hasFacts(s)) score *= 1.25;
      if (si === 0) score *= 1.3;
      if (pi === firstBody) score *= 1.5;
      else if (pi <= firstBody + 2) score *= 1.15;
      cands.push({ text: s, para: pi, idxInPara: si, score });
    });
  });

  const total = cands.length;
  const k = maxPoints ?? Math.max(4, Math.min(7, Math.round(total * 0.14)));
  if (total <= k) {
    const all = cands.map((c) => ({ text: c.text, para: c.para }));
    return { points: all, words: all.reduce((n, c) => n + wordCount(c.text), 0) };
  }

  const picked: Cand[] = [];
  // Luôn có một câu ở đoạn đầu để người đọc biết bài nói về gì.
  const lead = cands.filter((c) => c.para === firstBody).sort((a, b) => b.score - a.score)[0];
  if (lead) picked.push(lead);
  for (const c of [...cands].sort((a, b) => b.score - a.score)) {
    if (picked.length >= k) break;
    if (picked.includes(c)) continue;
    // Bỏ câu gần như trùng ý với câu đã chọn.
    const ws = new Set(tokens(c.text));
    const dup = picked.some((p) => {
      const pw = tokens(p.text);
      const common = pw.filter((w) => ws.has(w)).length;
      return common / Math.max(1, Math.min(ws.size, pw.length)) > 0.7;
    });
    if (!dup) picked.push(c);
  }
  picked.sort((a, b) => a.para - b.para || a.idxInPara - b.idxInPara);
  const points = picked.map((c) => ({ text: c.text, para: c.para }));
  return { points, words: points.reduce((n, c) => n + wordCount(c.text), 0) };
}

/** Bài được coi là "rất dài" khi vượt ngưỡng này (từ). */
export const LONG_ARTICLE_WORDS = 600;

/** Thời gian đọc ước tính (phút), 200 từ/phút với người học. */
export const readMinutes = (words: number): number => Math.max(1, Math.round(words / 200));
