import { shuffle, type Rand } from './quiz';
import { summarize, type Para } from './summarize';
import type { ReadingQuestion } from './types';

/**
 * Câu hỏi HIỂU BÀI sinh tự động (không cần AI), thay cho kiểu chỉ hỏi "từ này nghĩa là gì":
 *  - Ý chính: chọn câu tóm tắt đúng của bài; phương án sai là ý chính của các bài khác.
 *  - Chi tiết: chọn câu ĐÚNG theo bài; ba phương án sai là chính câu đó nhưng bị thay một
 *    chi tiết (số liệu, tên sản phẩm, mã CVE…) bằng chi tiết khác có trong bài.
 * Hàm thuần, nhận `rand` để test tất định.
 */

/** Chi tiết có thể hoán đổi trong câu. */
type Kind = 'num' | 'cve' | 'name';

interface Swappable {
  kind: Kind;
  token: string;
}

const MONTHS = 'January|February|March|April|May|June|July|August|September|October|November|December';
const NUM_RE = new RegExp(`\\bCVE-\\d{4}-\\d{3,}\\b|\\b\\d[\\d,.]*%?(?:\\s?(?:million|billion|thousand|percent))?`, 'g');
const NAME_RE = /(?<=[a-z,;:]\s)(?:[A-Z][A-Za-z0-9]{2,}(?:\s[A-Z][A-Za-z0-9]{2,})?)/g;
/** Chữ hoa nhưng không phải tên sản phẩm/tổ chức. */
const NAME_SKIP = new RegExp(`^(?:${MONTHS}|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|The|This|That|These|Those|However|According|Its|His|Her|They)$`);

/** Dạng số: mọi cụm chữ số thành 9 (10.0 và 9.8 cùng dạng "9.9"), để phương án nhiễu trông hợp lý. */
const shapeOf = (t: string): string => t.replace(/\d+/g, '9');

/** Số phiên bản kiểu 2.5.8.13 không phải số liệu để hoán đổi. */
const isVersion = (t: string): boolean => /\d+\.\d+\.\d+/.test(t);

/** Các từ chính của câu (bỏ chữ số) để tránh hai câu hỏi gần giống nhau. */
const sig = (s: string): Set<string> => new Set((s.toLowerCase().replace(/\d+/g, ' ').match(/[a-z]{4,}/g) ?? []));

function similar(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let common = 0;
  for (const x of a) if (b.has(x)) common++;
  return common / Math.min(a.size, b.size);
}

function swappables(s: string): Swappable[] {
  const out: Swappable[] = [];
  for (const m of s.matchAll(NUM_RE)) {
    const t = m[0].replace(/[.,]$/, '');
    // Bỏ số quá ngắn (năm lẻ, số thứ tự 1 chữ số) để phương án sai đỡ vô nghĩa.
    if (/^CVE/.test(t)) out.push({ kind: 'cve', token: t });
    else if (t.length >= 2 && !isVersion(t)) out.push({ kind: 'num', token: t });
  }
  for (const m of s.matchAll(NAME_RE)) {
    if (!NAME_SKIP.test(m[0].split(' ')[0])) out.push({ kind: 'name', token: m[0] });
  }
  return out;
}

const RANK: Record<Kind, number> = { num: 0, name: 1, cve: 2 };

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Cắt gọn một câu dài thành tối đa `max` ký tự (ở khoảng trắng). */
export function clip(s: string, max = 190): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(' ')).trimEnd()}…`;
}

/** Kho chi tiết cùng loại trong cả bài, để làm phương án nhiễu. */
function pools(paragraphs: Para[]): Record<Kind, string[]> {
  const sets: Record<Kind, Set<string>> = { num: new Set(), cve: new Set(), name: new Set() };
  for (const p of paragraphs) {
    for (const sw of swappables(p.text)) sets[sw.kind].add(sw.token);
  }
  return { num: [...sets.num], cve: [...sets.cve], name: [...sets.name] };
}

/**
 * Câu hỏi chi tiết từ các câu chính của bài. Mỗi câu hỏi:
 * "Which statement is correct according to the article?" + 4 phương án.
 */
export function detailQuestions(paragraphs: Para[], count: number, rand: Rand = Math.random): ReadingQuestion[] {
  const pool = pools(paragraphs);
  // Lấy dư câu chính để còn lọc những câu đổi chi tiết được.
  const keys = summarize(paragraphs, 18).points;
  const out: ReadingQuestion[] = [];
  const used = new Set<string>();
  const sigs: Set<string>[] = [];
  for (const k of keys) {
    if (out.length >= count) break;
    const sentence = k.text;
    if (sentence.length > 230) continue;
    const sw = swappables(sentence)
      // Ưu tiên số liệu rồi tên riêng; mã CVE chỉ dùng khi bài có đủ mã CVE khác để làm nhiễu.
      .sort((a, b) => RANK[a.kind] - RANK[b.kind]);
    const candidates = (x: Swappable) =>
      pool[x.kind].filter(
        (p) => p.toLowerCase() !== x.token.toLowerCase() && (x.kind !== 'num' || shapeOf(p) === shapeOf(x.token)),
      );
    const pick = sw.find((x) => candidates(x).length >= 3);
    if (!pick || used.has(pick.token)) continue;
    // Không hỏi hai câu gần giống nhau (ví dụ cả danh sách CVE chỉ khác mã).
    const mine = sig(sentence);
    if (sigs.some((g) => similar(g, mine) > 0.6)) continue;
    const others = shuffle(candidates(pick), rand).slice(0, 3);
    const re = new RegExp(escapeRe(pick.token));
    const wrong = others.map((o) => sentence.replace(re, o));
    const options = shuffle([sentence, ...wrong], rand).map((o) => clip(o));
    const right = clip(sentence);
    used.add(pick.token);
    sigs.push(mine);
    out.push({
      q: 'Which statement is correct according to the article?',
      options,
      answer: options.indexOf(right),
      explain: `Bài viết nói: “${clip(sentence, 220)}”`,
    });
  }
  return out;
}

/**
 * Câu hỏi ý chính: đúng = câu tóm tắt đầu của bài; sai = câu tóm tắt đầu của bài khác.
 * Cần ít nhất 3 bài khác; không đủ thì trả null.
 */
export function mainIdeaQuestion(
  paragraphs: Para[],
  otherLeads: string[],
  rand: Rand = Math.random,
): ReadingQuestion | null {
  const lead = summarize(paragraphs, 4).points[0]?.text;
  const wrong = shuffle(
    otherLeads.filter((l) => l && l !== lead),
    rand,
  ).slice(0, 3);
  if (!lead || wrong.length < 3) return null;
  const options = shuffle([lead, ...wrong], rand).map((o) => clip(o, 170));
  return {
    q: 'What is the article mainly about?',
    options,
    answer: options.indexOf(clip(lead, 170)),
    explain: `Ý chính của bài: “${clip(lead, 200)}”`,
  };
}

/** Câu mở đầu đại diện của một bài, dùng làm phương án nhiễu cho bài khác. */
export function leadOf(paragraphs: Para[]): string {
  return summarize(paragraphs, 4).points[0]?.text ?? '';
}
