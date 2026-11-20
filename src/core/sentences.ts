import { shuffle, type Rand } from './quiz';
import type { VocabWord } from './types';

/**
 * Ghép từ đã học thành câu ngắn kiểu công sở (TOEIC) có bản dịch, để hỏi
 * "chọn bản dịch đúng". Dùng cho kỹ năng Dịch câu của Nhãn Thần (Lv6) và
 * dạng câu "dịch theo cụm" trong Thách đấu. Không cần mạng hay AI.
 */

type Slot = 'n' | 'v' | 'adj';

interface Template {
  en: string;
  vi: string;
}

/** Mỗi mẫu dùng các chỗ trống {n} {v} {adj}; khoá = các loại từ cần có. */
const TEMPLATES: Record<string, Template[]> = {
  n: [
    { en: 'The security team discussed the {n} at this morning’s meeting.', vi: 'Đội bảo mật đã thảo luận về {n} trong cuộc họp sáng nay.' },
    { en: 'Please add the {n} to the weekly report.', vi: 'Vui lòng thêm {n} vào báo cáo hằng tuần.' },
    { en: 'Our manager asked about the {n} in an email.', vi: 'Quản lý của chúng tôi đã hỏi về {n} trong một email.' },
    { en: 'The client wants more details on the {n}.', vi: 'Khách hàng muốn biết thêm chi tiết về {n}.' },
  ],
  // Động từ trong bài bảo mật hầu hết là ngoại động từ nên luôn có tân ngữ.
  v: [
    { en: 'We need to {v} the system as soon as possible.', vi: 'Chúng ta cần {v} hệ thống càng sớm càng tốt.' },
    { en: 'The IT department will {v} the server before the deadline.', vi: 'Phòng IT sẽ {v} máy chủ trước hạn chót.' },
    { en: 'The director decided not to {v} the network this quarter.', vi: 'Giám đốc quyết định không {v} mạng trong quý này.' },
  ],
  adj: [
    { en: 'The report says the server is {adj}.', vi: 'Báo cáo cho biết máy chủ {adj}.' },
    { en: 'According to the vendor, the new system is {adj}.', vi: 'Theo nhà cung cấp, hệ thống mới {adj}.' },
  ],
  'n+v': [
    { en: 'All staff must {v} the {n} before Friday.', vi: 'Toàn bộ nhân viên phải {v} {n} trước thứ Sáu.' },
    { en: 'The supervisor asked us to {v} the {n} today.', vi: 'Người giám sát yêu cầu chúng tôi {v} {n} hôm nay.' },
  ],
  'n+adj': [
    { en: 'The analyst found that the {n} was {adj}.', vi: 'Chuyên viên phân tích phát hiện {n} {adj}.' },
  ],
};

const NOT_NOUN_PHRASE = /\b(out|as|with|to|back|ahead|at|for|in|on|by|around|of|if|once|now|own|recently)\b/;

/** Loại chỗ trống mà từ này điền được; null nếu không ghép được (trạng từ, cụm giới từ…). */
export function slotOf(w: VocabWord): Slot | null {
  const pos = (w.pos ?? '').toLowerCase();
  if (pos === 'n') return 'n';
  if (pos === 'v') return 'v';
  if (pos === 'adj') return 'adj';
  if (pos === 'phrase' && !NOT_NOUN_PHRASE.test(w.en.toLowerCase())) return 'n';
  return null;
}

/** Nghĩa ngắn để chèn vào câu: bỏ phần trong ngoặc, lấy nghĩa đầu tiên. */
export function shortVi(vi: string): string {
  return vi
    .replace(/\([^)]*\)/g, '')
    .split(/[,;/]/)[0]
    .replace(/\s+/g, ' ')
    .trim();
}

function fill(t: string, words: Partial<Record<Slot, string>>): string {
  return t.replace(/\{(n|v|adj)\}/g, (_, k: Slot) => words[k] ?? '');
}

export interface SentenceQuestion {
  /** Câu tiếng Anh cần dịch. */
  en: string;
  /** 4 bản dịch, đã trộn. */
  options: string[];
  answer: string;
  /** Các từ đã học được ghép vào câu. */
  words: VocabWord[];
}

/**
 * Ghép một câu từ các từ đã học và sinh 3 bản dịch sai: thay từ khác cùng
 * loại, hoặc giữ từ nhưng đổi ngữ cảnh câu. Null nếu không đủ từ.
 */
export function makeSentence(pool: VocabWord[], rand: Rand = Math.random): SentenceQuestion | null {
  const bySlot: Record<Slot, VocabWord[]> = { n: [], v: [], adj: [] };
  const seen = new Set<string>();
  for (const w of pool) {
    const s = slotOf(w);
    const key = w.en.toLowerCase();
    if (!s || seen.has(key) || !shortVi(w.vi)) continue;
    seen.add(key);
    bySlot[s].push(w);
  }
  const shapes = Object.keys(TEMPLATES).filter((k) =>
    k.split('+').every((s) => bySlot[s as Slot].length >= (k.includes('+') ? 2 : 2)),
  );
  if (shapes.length === 0) return null;
  const shape = shuffle(shapes, rand)[0];
  const slots = shape.split('+') as Slot[];
  const tpls = TEMPLATES[shape];
  const tpl = shuffle(tpls, rand)[0];

  const picked: Partial<Record<Slot, VocabWord>> = {};
  for (const s of slots) picked[s] = shuffle(bySlot[s], rand)[0];
  const en = fill(tpl.en, Object.fromEntries(slots.map((s) => [s, picked[s]!.en])));
  const viWords = Object.fromEntries(slots.map((s) => [s, shortVi(picked[s]!.vi)]));
  const answer = cap(fill(tpl.vi, viWords));

  // Đáp án nhiễu, ưu tiên theo thứ tự: (1) giữ nghĩa từ nhưng đổi ngữ cảnh câu,
  // (2) giữ câu nhưng thay một từ cùng loại, (3) đổi cả câu lẫn từ.
  const alts = (sl: Slot) => bySlot[sl].filter((w) => w !== picked[sl]);
  const swapped = (t: Template) =>
    slots.flatMap((sl) => alts(sl).map((alt) => cap(fill(t.vi, { ...viWords, [sl]: shortVi(alt.vi) }))));
  const others = tpls.filter((t) => t !== tpl);
  const groups = [
    shuffle(others.map((t) => cap(fill(t.vi, viWords))), rand).slice(0, 1),
    shuffle(swapped(tpl), rand),
    shuffle(others.flatMap(swapped), rand),
  ];
  const wrong = new Set<string>();
  for (const g of groups) {
    for (const v of g) {
      if (wrong.size >= 3) break;
      if (v !== answer) wrong.add(v);
    }
  }
  if (wrong.size < 3) return null;
  return {
    en,
    options: shuffle([answer, ...[...wrong].slice(0, 3)], rand),
    answer,
    words: slots.map((s) => picked[s]!),
  };
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
