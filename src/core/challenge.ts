import { domainOf, DOMAINS, SYNONYMS } from '../data/security';
import { shuffle, type Rand } from './quiz';
import { makeSentence } from './sentences';
import type { VocabWord } from './types';

/**
 * Thách đấu (bản 4.5): bài kiểm tra khó hơn Khiêu chiến, lấy từ các từ đã
 * thuộc. Trộn bốn dạng:
 *  - spell: nhìn nghĩa tiếng Việt, bấm ô chữ cái để điền từ tiếng Anh
 *  - sentence: dịch một câu ghép từ các từ đã học
 *  - synonym: chọn từ đồng nghĩa
 *  - domain: từ này liên quan chủ yếu tới lĩnh vực bảo mật nào
 *  - listen: nghe câu (ghép từ các từ đã học), bấm các ô từ để xếp lại đúng câu
 * Dạng nào không sinh được (thiếu dữ liệu) thì thay bằng nhìn nghĩa chọn từ.
 */
export interface SpellQuestion {
  kind: 'spell';
  word: VocabWord;
  /** Đáp án viết thường, giữ khoảng trắng để chia ô theo từ. */
  answer: string;
  /** Các ô chữ đã trộn (gồm cả chữ nhiễu), 10–20 ô. */
  tiles: string[];
}

export interface PickQuestion {
  /** meaning: nhìn nghĩa chọn từ; en2vi: nhìn từ chọn nghĩa. */
  kind: 'sentence' | 'synonym' | 'domain' | 'meaning' | 'en2vi';
  word: VocabWord;
  prompt: string;
  options: string[];
  answer: string;
}

/** Nghe rồi bấm ô từ bỏ lên thành câu (kiểu Duolingo). */
export interface ListenQuestion {
  kind: 'listen';
  word: VocabWord;
  /** Câu được đọc lên. */
  text: string;
  /** Các từ đúng theo thứ tự (không dấu câu). */
  answer: string[];
  /** Ô từ đã trộn: các từ trong câu + vài từ nhiễu. */
  tiles: string[];
  /** Bản dịch, hiện sau khi trả lời. */
  vi: string;
}

export type DuelQuestion = SpellQuestion | PickQuestion | ListenQuestion;

const tokens = (text: string) =>
  text
    .replace(/[’']/g, "'")
    .replace(/[.,!?;:]/g, '')
    .split(/\s+/)
    .filter(Boolean);

/** Từ dễ nghe nhầm: mạo từ, giới từ, thì động từ, từ gần âm trong câu mẫu. */
const SOUND_ALIKE: Record<string, string[]> = {
  the: ['a', 'they', 'then'],
  a: ['the', 'an', 'of'],
  to: ['too', 'two', 'do'],
  we: ['will', 'he', 'were'],
  need: ['needs', 'needed', 'knee'],
  must: ['most', 'might', 'mast'],
  will: ['well', 'would', "we'll"],
  before: ['after', 'for', 'be'],
  today: ['to', 'day', 'tomorrow'],
  system: ['systems', 'sister', 'assist'],
  server: ['service', 'servers', 'survey'],
  network: ['networks', 'net', 'work'],
  report: ['reports', 'support', 'resort'],
  says: ['said', 'say', 'sees'],
  is: ['was', 'his', 'as'],
  was: ['is', 'were', 'wars'],
  new: ['knew', 'now', 'news'],
  not: ['note', 'knot', 'nod'],
  this: ['these', 'that', 'his'],
  that: ['what', 'than', 'this'],
  all: ['call', 'old', 'whole'],
  staff: ['stuff', 'stiff', 'staffs'],
  asked: ['ask', 'asks', 'axed'],
  us: ['as', 'is', 'use'],
  decided: ['divided', 'decide', 'deciding'],
  quarter: ['water', 'quarters', 'order'],
  vendor: ['vender', 'vendors', 'window'],
  according: ['recording', 'accord', 'according to'],
  analyst: ['analysis', 'analyze', 'analysts'],
  found: ['find', 'fund', 'founded'],
  friday: ['monday', 'fried', 'freely'],
  soon: ['son', 'sun', 'noon'],
  possible: ['possibly', 'passable', 'impossible'],
  team: ['teams', 'teen', 'theme'],
  meeting: ['meetings', 'meting', 'mining'],
  please: ['police', 'plays', 'pleased'],
  manager: ['managers', 'manage', 'manger'],
  client: ['clients', 'climb', 'clean'],
};

/**
 * Biến thể dễ nghe nhầm của một từ: bảng gần âm, và với từ vựng đã học thì
 * thêm dạng số nhiều (danh từ) hoặc -s/-ed (động từ) — chỉ dạng có thật.
 */
function variants(t: string, posOf: Map<string, string>): string[] {
  const w = t.toLowerCase();
  const out = [...(SOUND_ALIKE[w] ?? [])];
  const pos = posOf.get(w);
  if (pos === 'n' && !w.endsWith('s')) out.push(/(ch|sh|x)$/.test(w) ? `${w}es` : `${w}s`);
  if (pos === 'v') {
    out.push(w.endsWith('e') ? `${w}d` : `${w}ed`);
    out.push(/(ch|sh|x|s)$/.test(w) ? `${w}es` : `${w}s`);
  }
  return out;
}

/** Khoảng cách sửa chữ (Levenshtein) — để tìm từ đã học viết gần giống. */
function editDistance(a: string, b: string): number {
  const d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return d[b.length];
}

/**
 * Câu Nghe: đọc một câu ghép từ các từ đã học. Ô từ = từ trong câu + nhiều từ
 * nhiễu dễ nghe nhầm (gần âm, số nhiều/quá khứ, từ đã học viết gần giống),
 * để không thể đoán bằng cách loại trừ khi có ít ô.
 */
export function makeListen(pool: VocabWord[], rand: Rand = Math.random): ListenQuestion | null {
  const s = makeSentence(pool, rand);
  if (!s) return null;
  const answer = tokens(s.en);
  const inSentence = new Set(answer.map((t) => t.toLowerCase()));
  const want = Math.min(12, Math.max(8, answer.length));
  const fresh = (list: string[]) => list.filter((t) => t && !inSentence.has(t.toLowerCase()));

  // 1) Gần âm / biến thể của chính các từ trong câu.
  const posOf = new Map(pool.filter((w) => !w.en.includes(' ')).map((w) => [w.en.toLowerCase(), (w.pos ?? '').toLowerCase()]));
  const alike = fresh(answer.flatMap((t) => variants(t, posOf)));
  // 2) Từ đã học viết gần giống từ trong câu.
  const learned = [...new Set(pool.flatMap((w) => tokens(w.en)))];
  const near = fresh(
    learned.filter((t) => answer.some((a) => a.length > 3 && editDistance(a.toLowerCase(), t.toLowerCase()) <= 3)),
  );
  // 3) Còn thiếu thì lấy từ đã học bất kỳ.
  const rest = fresh(learned);

  const extra: string[] = [];
  const seen = new Set<string>();
  for (const group of [shuffle(alike, rand), shuffle(near, rand), shuffle(rest, rand)]) {
    for (const t of group) {
      if (extra.length >= want) break;
      const k = t.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      extra.push(t);
    }
  }
  return {
    kind: 'listen',
    word: s.words[0],
    text: s.en,
    answer,
    tiles: shuffle([...answer, ...extra], rand),
    vi: s.answer,
  };
}

/** Đúng nếu các ô đã chọn ghép lại đúng câu (không phân biệt hoa thường). */
export function checkListen(q: ListenQuestion, picked: string[]): boolean {
  return picked.map((t) => t.toLowerCase()).join(' ') === q.answer.map((t) => t.toLowerCase()).join(' ');
}

const LETTERS = 'eeeaaaiiioootttnnnsssrrrllcdmpuhgbfywkv';

/** Từ điền được bằng ô chữ: chỉ chữ cái và khoảng trắng, tối đa 14 chữ cái. */
export function spellable(en: string): boolean {
  const t = en.trim().toLowerCase();
  return /^[a-z]+( [a-z]+)*$/.test(t) && t.replace(/ /g, '').length <= 14;
}

/** Chữ dễ nhầm với nhau (hình dạng hoặc âm), dùng làm ô nhiễu. */
const LOOK_ALIKE: Record<string, string> = {
  a: 'eo', e: 'ai', i: 'ely', o: 'au', u: 'ov', y: 'iv',
  b: 'dp', d: 'bt', p: 'bq', q: 'pg', g: 'jq', j: 'g',
  m: 'nw', n: 'mh', h: 'n', w: 'vm', v: 'wu',
  c: 'ks', k: 'c', s: 'cz', z: 's', x: 'ks',
  l: 'ir', r: 'l', t: 'fd', f: 't',
};

export function makeSpell(word: VocabWord, rand: Rand = Math.random): SpellQuestion {
  const answer = word.en.trim().toLowerCase().replace(/\s+/g, ' ');
  const letters = answer.replace(/ /g, '').split('');
  // Nhiều ô nhiễu (≥ 8) để không đoán được bằng cách loại trừ; tối đa 22 ô.
  const total = Math.min(22, Math.max(14, letters.length + 8));
  const extra: string[] = [];
  for (let i = 0; extra.length < total - letters.length; i++) {
    const src = letters[Math.floor(rand() * letters.length)];
    const alike = LOOK_ALIKE[src];
    // 2/3 là chữ dễ nhầm với chữ trong từ, còn lại ngẫu nhiên.
    extra.push(
      alike && rand() < 0.67 ? alike[Math.floor(rand() * alike.length)] : LETTERS[Math.floor(rand() * LETTERS.length)],
    );
  }
  return { kind: 'spell', word, answer, tiles: shuffle([...letters, ...extra], rand) };
}

/** Đúng nếu các chữ đã chọn ghép lại bằng đáp án (bỏ khoảng trắng). */
export function checkSpell(q: SpellQuestion, picked: string[]): boolean {
  return picked.join('') === q.answer.replace(/ /g, '');
}

function makeSynonym(word: VocabWord, pool: VocabWord[], rand: Rand): PickQuestion | null {
  const syn = SYNONYMS[word.en.toLowerCase()];
  if (!syn) return null;
  // Đáp án nhiễu: đồng nghĩa của từ khác (không trùng nghĩa với từ đang hỏi).
  const others = shuffle(
    Object.entries(SYNONYMS)
      .filter(([k, v]) => k !== word.en.toLowerCase() && v !== syn && k !== syn)
      .map(([, v]) => v),
    rand,
  );
  const prefer = pool.map((w) => SYNONYMS[w.en.toLowerCase()]).filter((v): v is string => !!v && v !== syn);
  const wrong = [...new Set([...shuffle(prefer, rand), ...others])].slice(0, 3);
  if (wrong.length < 3) return null;
  return {
    kind: 'synonym',
    word,
    prompt: word.en,
    options: shuffle([syn, ...wrong], rand),
    answer: syn,
  };
}

function makeDomain(word: VocabWord, rand: Rand): PickQuestion | null {
  const d = domainOf(word.en, word.vi);
  if (!d) return null;
  const wrong = shuffle(
    DOMAINS.filter((x) => x.id !== d.id && !x.match.test(word.en.toLowerCase()) && !x.match.test(word.vi.toLowerCase())),
    rand,
  ).slice(0, 3);
  if (wrong.length < 3) return null;
  return {
    kind: 'domain',
    word,
    prompt: word.en,
    options: shuffle([d.label, ...wrong.map((x) => x.label)], rand),
    answer: d.label,
  };
}

function makeMeaning(word: VocabWord, pool: VocabWord[], rand: Rand): PickQuestion {
  const wrong = shuffle(
    pool.filter((w) => w.en.toLowerCase() !== word.en.toLowerCase()),
    rand,
  )
    .slice(0, 3)
    .map((w) => w.en);
  return { kind: 'meaning', word, prompt: word.vi, options: shuffle([word.en, ...wrong], rand), answer: word.en };
}

/** Số câu của một lượt Thách đấu: 15–20 tuỳ số từ đã thuộc. */
export function duelSize(words: number): number {
  return Math.min(20, Math.max(15, words));
}

/** Kế hoạch dạng câu theo thứ tự: chữ cái, câu, đồng nghĩa, lĩnh vực xen kẽ. */
const PLAN: DuelQuestion['kind'][] = [
  'spell',
  'listen',
  'synonym',
  'sentence',
  'domain',
  'spell',
  'listen',
  'synonym',
  'domain',
];

/**
 * Sinh một lượt Thách đấu từ các từ đã thuộc. Cần ít nhất 4 từ để có 4 đáp án.
 */
export function makeDuel(words: VocabWord[], rand: Rand = Math.random): DuelQuestion[] {
  if (words.length < 4) return [];
  const size = duelSize(words.length);
  let order = shuffle(words, rand);
  const out: DuelQuestion[] = [];
  let wi = 0;
  const nextWord = () => {
    if (wi >= order.length) {
      order = shuffle(words, rand);
      wi = 0;
    }
    return order[wi++];
  };
  for (let i = 0; out.length < size && i < size * 3; i++) {
    const kind = PLAN[i % PLAN.length];
    const w = nextWord();
    let q: DuelQuestion | null = null;
    if (kind === 'spell') q = spellable(w.en) ? makeSpell(w, rand) : null;
    else if (kind === 'synonym') q = makeSynonym(w, words, rand);
    else if (kind === 'domain') q = makeDomain(w, rand);
    else if (kind === 'listen') q = makeListen(words, rand);
    else if (kind === 'sentence') {
      const s = makeSentence(words, rand);
      if (s) q = { kind: 'sentence', word: s.words[0], prompt: s.en, options: s.options, answer: s.answer };
    }
    out.push(q ?? makeMeaning(w, words, rand));
  }
  return out;
}
