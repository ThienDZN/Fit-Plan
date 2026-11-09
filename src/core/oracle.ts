/**
 * Bộ não offline của Nhãn Thần khi chat: nhận câu hỏi, đoán ý định bằng
 * từ khoá (bỏ dấu tiếng Việt) và trả lời bằng số liệu thật của người dùng.
 * Trí tuệ mở dần theo dạng tiến hóa: ý định nào cần trí tuệ chưa mở thì
 * Nhãn Thần từ chối và nhắc tiến hóa. Hàm thuần, không phụ thuộc UI.
 */
import type { Evolution, MascotSkill } from './mascot';
import { MASCOT_STAGES, daysToEvolve } from './mascot';
import type { DayKind, WeekRecap } from './summary';
import type { VocabWord } from './types';

export interface OracleContext {
  today: DayKind;
  hour: number;
  words: VocabWord[];
  streak: number;
  passed: number;
  levels: number;
  evo: Evolution;
  lastWeek: number;
  recap: WeekRecap;
  /** Cân nặng đang dùng (kg). */
  kg: number;
  /** Cân nặng mục tiêu (kg). */
  goalKg: number;
  /** Tổng kcal đã đốt từ trước tới nay. */
  totalKcal: number;
  rankName: string;
}

/** Câu đố đang chờ người dùng trả lời. */
export interface PendingQuiz {
  en: string;
  vi: string;
}

export interface OracleReply {
  text: string;
  /** Có câu đố mới thì lưu lại để chấm câu trả lời kế tiếp. */
  quiz?: PendingQuiz | null;
}

export type Intent =
  | 'greet'
  | 'who'
  | 'help'
  | 'streak'
  | 'body'
  | 'quiz'
  | 'tip'
  | 'quote'
  | 'forecast'
  | 'report'
  | 'evolve'
  | 'why'
  | 'thanks'
  | 'mood'
  | 'time'
  | 'joke'
  | 'insult'
  | 'love'
  | 'bye'
  | 'roast'
  | 'unknown';

type Rand = () => number;

/** Bỏ dấu, chữ thường, gọn khoảng trắng để so từ khoá. */
export function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const KEYWORDS: [Intent, RegExp][] = [
  ['who', /\b(may|ban) la (ai|gi|con gi)\b|nhan than la|\bwho are you\b/],
  ['why', /\b(tai sao|vi sao|sao (may|ban)|tu dau|den tu|xuat hien|o day lam gi|muc dich)\b/],
  ['thanks', /\b(cam on|thank|thanks|cảm ơn|tks)\b/],
  ['bye', /\b(tam biet|bye|di ngu|gap lai|pp)\b/],
  ['mood', /\b(khoe khong|(may|ban) the nao|on khong|sao roi|vui khong|buon khong|met khong|how are you)\b/],
  ['time', /\b(may gio|ngay may|hom nay la|thu may|bay gio)\b/],
  ['joke', /\b(cuoi|dua|ke chuyen|joke|hai huoc|vui ve)\b/],
  ['insult', /\b(ngu|dan|do ngoc|vo dung|dot|kem|lo)\b/],
  ['love', /\b(yeu|thich may|thuong|crush|nho may)\b/],
  ['roast', /\b(khia|chui|mang|roast)\b/],
  ['help', /\b(giup|lam duoc gi|biet gi|biet lam gi|help|huong dan|tri tue)\b/],
  ['forecast', /\b(du bao|bao gio|khi nao|bao lau|forecast)\b/],
  ['evolve', /\b(tien hoa|nang cap|nguyen lieu|evolve|dang tiep)\b/],
  ['report', /\b(bao cao|tuan truoc|tom tat|report)\b/],
  ['quiz', /\b(do|quiz|kiem tra tu|hoi tu|test tu)\b/],
  ['tip', /\b(meo|tip|toeic|part \d|ngu phap|grammar)\b/],
  ['quote', /\b(cau noi|dong luc|truyen cam hung|quote|motivat)/],
  ['streak', /\b(chuoi|ky luat|streak|lien tiep)\b/],
  ['body', /\b(can|kg|calo|kcal|mo|giam can|beo|rank|dot)\b/],
  ['greet', /^(chao|xin chao|hi|hello|hey|e|alo|yo)\b/],
];

export function detectIntent(input: string): Intent {
  const t = fold(input);
  for (const [intent, re] of KEYWORDS) if (re.test(t)) return intent;
  return 'unknown';
}

/** Trí tuệ cần có để trả lời từng ý định ('roast' luôn có sẵn). */
export const INTENT_SKILL: Partial<Record<Intent, MascotSkill>> = {
  quiz: 'quiz',
  streak: 'stats',
  body: 'stats',
  tip: 'tips',
  quote: 'quotes',
  forecast: 'forecast',
  report: 'report',
};

const pick = <T>(list: readonly T[], rand: Rand): T => list[Math.floor(rand() * list.length) % list.length];

/** Dạng tiến hóa đầu tiên mở trí tuệ `skill`. */
function stageWith(skill: MascotSkill) {
  return MASCOT_STAGES.find((s) => s.skill === skill)!;
}

/** So câu trả lời đố từ: đúng nếu khớp một trong các nghĩa (bỏ dấu, bỏ ngoặc). */
export function checkQuiz(answer: string, quiz: PendingQuiz): boolean {
  const a = fold(answer).replace(/[.!?]/g, '');
  if (a.length < 2) return false;
  const meanings = fold(quiz.vi)
    .replace(/\([^)]*\)/g, '')
    .split(/[,;/]/)
    .map((m) => m.trim())
    .filter(Boolean);
  return meanings.some((m) => m === a || (a.length >= 3 && (m.includes(a) || a.includes(m))));
}

export interface OracleLines {
  greet: readonly string[];
  why: readonly string[];
  thanks: readonly string[];
  mood: readonly string[];
  time: (now: Date) => string;
  joke: readonly string[];
  insult: readonly string[];
  love: readonly string[];
  bye: readonly string[];
  unknown: readonly string[];
  who: string;
  help: (abilities: string[]) => string;
  locked: (stage: string) => string;
  roast: readonly string[];
  streak: (n: number) => string;
  body: (kg: number, goal: number, total: number, rank: string) => string;
  quizAsk: (en: string) => string;
  quizEmpty: string;
  quizRight: (en: string, vi: string) => string;
  quizWrong: (en: string, vi: string) => string;
  tips: readonly string[];
  quotes: readonly (readonly [string, string])[];
  forecast: (perWeek: number, days: number) => string;
  forecastNone: string;
  maxed: string;
  report: (trained: number, rested: number, missed: number, burn: number) => string;
  evolveReady: (name: string) => string;
  evolveNeed: (need: number, name: string) => string;
  skillNames: Record<MascotSkill, string>;
}

/**
 * Trả lời một tin nhắn. `quiz` là câu đố đang chờ (nếu có): tin nhắn kế
 * tiếp được chấm như câu trả lời, trừ khi người dùng hỏi sang chuyện khác.
 */
export function oracleReply(
  input: string,
  ctx: OracleContext,
  lines: OracleLines,
  quiz: PendingQuiz | null,
  rand: Rand = Math.random,
  now: Date = new Date(),
): OracleReply {
  const intent = detectIntent(input);

  if (quiz && (intent === 'unknown' || intent === 'greet')) {
    return checkQuiz(input, quiz)
      ? { text: lines.quizRight(quiz.en, quiz.vi), quiz: null }
      : { text: lines.quizWrong(quiz.en, quiz.vi), quiz: null };
  }

  const need = INTENT_SKILL[intent];
  if (need && !ctx.evo.skills.includes(need)) {
    return { text: lines.locked(stageWith(need).name), quiz: null };
  }

  switch (intent) {
    case 'greet':
      return { text: pick(lines.greet, rand), quiz: null };
    case 'who':
      return { text: lines.who, quiz: null };
    case 'why':
      return { text: pick(lines.why, rand), quiz: null };
    case 'thanks':
      return { text: pick(lines.thanks, rand), quiz: null };
    case 'mood':
      return { text: pick(lines.mood, rand), quiz: null };
    case 'time':
      return { text: lines.time(now), quiz: null };
    case 'joke':
      return { text: pick(lines.joke, rand), quiz: null };
    case 'insult':
      return { text: pick(lines.insult, rand), quiz: null };
    case 'love':
      return { text: pick(lines.love, rand), quiz: null };
    case 'bye':
      return { text: pick(lines.bye, rand), quiz: null };
    case 'roast':
      return { text: pick(lines.roast, rand), quiz: null };
    case 'help':
      return { text: lines.help(ctx.evo.skills.map((s) => lines.skillNames[s])), quiz: null };
    case 'streak':
      return { text: lines.streak(ctx.streak), quiz: null };
    case 'body':
      return { text: lines.body(ctx.kg, ctx.goalKg, ctx.totalKcal, ctx.rankName), quiz: null };
    case 'quiz': {
      if (ctx.words.length === 0) return { text: lines.quizEmpty, quiz: null };
      const w = pick(ctx.words, rand);
      return { text: lines.quizAsk(w.en), quiz: { en: w.en, vi: w.vi } };
    }
    case 'tip':
      return { text: pick(lines.tips, rand), quiz: null };
    case 'quote': {
      const [en, vi] = pick(lines.quotes, rand);
      return { text: `“${en}”\n${vi}`, quiz: null };
    }
    case 'forecast': {
      if (!ctx.evo.next) return { text: lines.maxed, quiz: null };
      const days = daysToEvolve(ctx.evo.toNext, ctx.lastWeek);
      return { text: days == null ? lines.forecastNone : lines.forecast(ctx.lastWeek, days), quiz: null };
    }
    case 'report':
      return {
        text: lines.report(ctx.recap.trained, ctx.recap.rested, ctx.recap.missed, ctx.recap.burn),
        quiz: null,
      };
    case 'evolve':
      if (!ctx.evo.next) return { text: lines.maxed, quiz: null };
      return {
        text: ctx.evo.canEvolve
          ? lines.evolveReady(ctx.evo.next.name)
          : lines.evolveNeed(ctx.evo.toNext, ctx.evo.next.name),
        quiz: null,
      };
    default:
      return { text: pick(lines.unknown, rand), quiz: null };
  }
}
