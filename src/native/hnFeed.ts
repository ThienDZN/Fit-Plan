import { domainOf } from '../data/security';
import { detailQuestions, leadOf, mainIdeaQuestion } from '../core/comprehension';
import { shuffle } from '../core/quiz';
import type { ReadingQuestion, ReadingTopic, ReadingVocab } from '../core/types';
import { WEEK_LEVELS } from '../core/weekly';
import { askAiLong, fetchText, type AiConfig } from './ai';

/**
 * Tự cập nhật 5 level của tuần theo tin mới nhất trên The Hacker News
 * (bản 4.5) và đọc bài ngay trong app.
 *
 * - Lấy danh sách tin từ RSS chính thức của The Hacker News.
 * - Tải từng bài, tách phần thân bài (#articlebody).
 * - Có AI (đã cài trong Cài đặt) thì nhờ AI soạn từ vựng + câu hỏi; không
 *   có thì tự soạn: lấy các từ bảo mật có trong kho từ của app xuất hiện
 *   trong bài làm từ vựng; câu hỏi chủ yếu kiểm tra HIỂU BÀI (ý chính + chi
 *   tiết đúng theo bài), chỉ kèm tối đa 2 câu nghĩa từ trong ngữ cảnh.
 */
export const RSS_URL = 'https://feeds.feedburner.com/TheHackersNews';

export interface FeedItem {
  title: string;
  link: string;
  date: string;
}

export interface Article {
  url: string;
  title: string;
  image?: string;
  paragraphs: { tag: 'p' | 'h' | 'li'; text: string }[];
  words: number;
}

/** Đọc RSS thành danh sách tin (mới nhất trước). */
export function parseRss(xml: string): FeedItem[] {
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  return [...doc.querySelectorAll('item')]
    .map((it) => {
      const pub = it.querySelector('pubDate')?.textContent ?? '';
      const t = Date.parse(pub);
      return {
        title: (it.querySelector('title')?.textContent ?? '').trim(),
        link: (it.querySelector('link')?.textContent ?? '').trim(),
        date: Number.isFinite(t) ? new Date(t).toISOString().slice(0, 10) : '',
      };
    })
    .filter((x) => x.title && /^https:\/\/thehackernews\.com\//.test(x.link));
}

const JUNK = /found this article interesting|follow us on|share on|subscribe to|sign up for|^advertisement$/i;

/** Tách phần thân bài từ HTML của The Hacker News. */
export function parseArticle(html: string, url: string): Article {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const root = doc.querySelector('#articlebody') ?? doc.querySelector('.articlebody') ?? doc.querySelector('article') ?? doc.body;
  const title =
    doc.querySelector('h1.story-title, h1')?.textContent?.trim() ??
    doc.querySelector('meta[property="og:title"]')?.getAttribute('content') ??
    '';
  const image = doc.querySelector('meta[property="og:image"]')?.getAttribute('content') ?? undefined;
  // Bỏ khung quảng cáo, script, khối chia sẻ trước khi đọc chữ.
  root.querySelectorAll('script, style, noscript, iframe, .dog_two, .cf.note-b, .ad, .advertisement').forEach((n) => n.remove());
  const paragraphs: Article['paragraphs'] = [];
  root.querySelectorAll('p, h2, h3, li').forEach((n) => {
    if (n.closest('li') && n.tagName !== 'LI') return;
    const text = (n.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (text.length < 2 || JUNK.test(text)) return;
    paragraphs.push({ tag: n.tagName === 'LI' ? 'li' : n.tagName === 'P' ? 'p' : 'h', text });
  });
  const words = paragraphs.reduce((s, p) => s + p.text.split(/\s+/).length, 0);
  return { url, title, image, paragraphs, words };
}

const articleCache = new Map<string, Promise<Article>>();

/** Tải và tách bài (nhớ trong phiên để mở lại nhanh). */
export function loadArticle(url: string): Promise<Article> {
  let p = articleCache.get(url);
  if (!p) {
    p = fetchText(url).then((html) => {
      const a = parseArticle(html, url);
      if (a.paragraphs.length < 3) throw new Error('empty article');
      return a;
    });
    p.catch(() => articleCache.delete(url));
    articleCache.set(url, p);
  }
  return p;
}

function slug(link: string): string {
  const path = link.replace(/^https:\/\/thehackernews\.com\//, '').replace(/\.html?$/, '');
  return `thn-${path.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase()}`.slice(0, 80);
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Câu đầu tiên của bài chứa `term` (cắt gọn ~220 ký tự). */
function sentenceWith(text: string, term: string): string | null {
  const re = new RegExp(`\\b${escapeRe(term)}\\b`, 'i');
  const s = text.split(/(?<=[.!?])\s+/).find((x) => re.test(x));
  if (!s) return null;
  return s.length > 220 ? `${s.slice(0, 217).trimEnd()}…` : s;
}

/**
 * Soạn bài không cần AI: từ trong kho xuất hiện trong bài làm từ vựng.
 * Câu hỏi: 1 câu ý chính (cần câu mở đầu của ≥ 3 bài khác làm nhiễu) + tới 4 câu chi tiết
 * "câu nào đúng theo bài" + tối đa 2 câu nghĩa từ trong ngữ cảnh. Null nếu bài quá ít nội dung.
 */
export function buildOffline(item: FeedItem, a: Article, dict: ReadingVocab[], otherLeads: string[] = []): ReadingTopic | null {
  const text = a.paragraphs.map((p) => p.text).join(' ');
  const found: { v: ReadingVocab; term: string }[] = [];
  const seen = new Set<string>();
  for (const v of dict) {
    const key = v.en.toLowerCase();
    if (seen.has(key)) continue;
    const term = [v.en, v.form].find((t) => t && new RegExp(`\\b${escapeRe(t)}\\b`, 'i').test(text));
    if (!term) continue;
    seen.add(key);
    found.push({ v, term });
  }
  if (found.length < 3) return null;
  // Ưu tiên cụm nhiều chữ và từ dài (khó hơn, đậm chất bảo mật).
  found.sort((x, y) => y.v.en.length - x.v.en.length);
  const vocab = found.slice(0, 14);

  const questions: ReadingQuestion[] = [];
  const main = mainIdeaQuestion(a.paragraphs, otherLeads);
  if (main) questions.push(main);
  questions.push(...detailQuestions(a.paragraphs, 4));
  // Câu hiểu bài là chính; bài ít chi tiết thì bù thêm câu từ vựng để đủ ~5 câu.
  const vocabLimit = Math.max(2, 5 - questions.length);
  let vocabQs = 0;
  for (const { v, term } of vocab) {
    if (vocabQs >= vocabLimit) break;
    const s = sentenceWith(text, term);
    if (!s) continue;
    const wrong = shuffle(
      dict.filter((d) => d.en.toLowerCase() !== v.en.toLowerCase() && d.vi !== v.vi),
    )
      .slice(0, 3)
      .map((d) => d.vi);
    const options = shuffle([v.vi, ...wrong]);
    questions.push({
      q: `“${s}” — In this sentence, what does “${term}” mean?`,
      options,
      answer: options.indexOf(v.vi),
      explain: `“${v.en}” (${v.pos}) ${v.ipa} = ${v.vi}`,
    });
    vocabQs++;
  }
  if (questions.length < 4) return null;
  return {
    id: slug(item.link),
    level: 0,
    title: item.title,
    topic: domainOf(`${item.title} ${a.paragraphs[0]?.text ?? ''}`, '')?.label.replace(/^.*\((.*)\)$/, '$1') ?? 'Security News',
    date: item.date,
    source: item.link,
    articleWords: a.words,
    vocab: vocab.map((x) => x.v),
    questions,
  };
}

/** Lấy JSON từ câu trả lời của AI (có thể bọc trong ```json). */
function pickJson(text: string): unknown {
  const m = text.match(/\{[\s\S]*\}/);
  return m ? JSON.parse(m[0]) : null;
}

function validTopic(raw: unknown): Pick<ReadingTopic, 'topic' | 'vocab' | 'questions'> | null {
  const r = raw as Partial<ReadingTopic> | null;
  if (!r || !Array.isArray(r.vocab) || !Array.isArray(r.questions)) return null;
  const vocab = r.vocab.filter(
    (v): v is ReadingVocab => !!v && typeof v.en === 'string' && typeof v.vi === 'string',
  ).map((v) => ({ en: v.en, form: v.form, pos: v.pos ?? 'n', ipa: v.ipa ?? '', vi: v.vi }));
  const questions = r.questions.filter(
    (q): q is ReadingQuestion =>
      !!q &&
      typeof q.q === 'string' &&
      Array.isArray(q.options) &&
      q.options.length === 4 &&
      Number.isInteger(q.answer) &&
      q.answer >= 0 &&
      q.answer < 4,
  );
  if (vocab.length < 5 || questions.length < 4) return null;
  return { topic: typeof r.topic === 'string' ? r.topic : 'Security News', vocab, questions };
}

const AI_PROMPT = `You are a TOEIC + cybersecurity English tutor for a Vietnamese learner.
From the news article below, produce STRICT JSON only (no prose) with this shape:
{"topic": "<2-3 word category, e.g. Vulnerability, Malware, Data Breach>",
 "vocab": [{"en": "<base form>", "form": "<form used in article if different>", "pos": "n|v|adj|adv|phrase", "ipa": "/.../", "vi": "<Vietnamese meaning in this context>"}],
 "questions": [{"q": "<English comprehension question>", "options": ["A","B","C","D"], "answer": <0-3>, "explain": "<short Vietnamese explanation>"}]}
Rules: 10-14 vocab items that a B1 learner needs to understand the article (security terms + TOEIC business words).
Exactly 6 questions that test UNDERSTANDING OF THE ARTICLE, one clearly correct option each, in this order:
1 main idea ("What is the article mainly about?"), 4 about specific facts, causes, numbers or consequences stated in the article (the learner must have read it to answer), 1 vocabulary-in-context.
Never ask only "which word is a synonym of X"; wrong options must be plausible but contradicted by the article.`;

async function buildWithAi(item: FeedItem, a: Article, ai: AiConfig): Promise<ReadingTopic | null> {
  const body = a.paragraphs.map((p) => p.text).join('\n').slice(0, 7000);
  const reply = await askAiLong(ai, [
    { role: 'system', content: AI_PROMPT },
    { role: 'user', content: `Title: ${item.title}\n\n${body}` },
  ]);
  const t = validTopic(pickJson(reply));
  if (!t) return null;
  return { id: slug(item.link), level: 0, title: item.title, date: item.date, source: item.link, articleWords: a.words, ...t };
}

/**
 * Soạn 5 bài mới nhất. Bài nào tải/soạn hỏng thì bỏ qua và lấy bài kế.
 * Tải dư vài bài trước để câu hỏi "ý chính" có ý chính của các bài khác làm phương án nhiễu.
 * Ném lỗi nếu không tải được RSS.
 */
export async function fetchLatestTopics(dict: ReadingVocab[], ai: AiConfig | null): Promise<ReadingTopic[]> {
  const items = parseRss(await fetchText(RSS_URL)).slice(0, 14);
  const loaded: { item: FeedItem; a: Article }[] = [];
  for (const item of items) {
    if (loaded.length >= WEEK_LEVELS + 3) break;
    try {
      loaded.push({ item, a: await loadArticle(item.link) });
    } catch {
      // Bài lỗi: bỏ qua.
    }
  }
  const leads = loaded.map((x) => leadOf(x.a.paragraphs));
  const out: ReadingTopic[] = [];
  for (const [i, { item, a }] of loaded.entries()) {
    if (out.length >= WEEK_LEVELS) break;
    try {
      let t: ReadingTopic | null = null;
      if (ai) t = await buildWithAi(item, a, ai).catch(() => null);
      t ??= buildOffline(item, a, dict, leads.filter((_, j) => j !== i));
      if (t) out.push(t);
    } catch {
      // Bài lỗi: bỏ qua.
    }
  }
  return out;
}

/** Bộ 5 bài của tuần, lưu riêng ngoài store (dữ liệu bài khá nặng). */
export interface WeekCache {
  /** Phiên bản cách soạn câu hỏi; bản cũ hơn bị bỏ để soạn lại (câu hỏi hiểu bài). */
  v?: number;
  week: string;
  source: 'feed' | 'bundled';
  at: number;
  topics: ReadingTopic[];
}

const CACHE_KEY = 'fitplan.hnWeek';
/** 2: câu hỏi hiểu bài (ý chính + chi tiết); 3: phương án nhiễu cùng dạng số, câu hỏi không trùng nhau. */
export const CACHE_VERSION = 3;

export function loadWeekCache(): WeekCache | null {
  try {
    const raw = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as WeekCache | null;
    // Bản cũ hơn vẫn dùng được (giữ nguyên các level đã qua); ToeicScreen soạn lại phần chưa qua qua cacheStale().
    return raw && typeof raw.week === 'string' && Array.isArray(raw.topics) ? raw : null;
  } catch {
    return null;
  }
}

/** Cache soạn bằng cách cũ: cần làm mới câu hỏi cho các level chưa qua. */
export const cacheStale = (c: WeekCache): boolean => c.v !== CACHE_VERSION;

export function saveWeekCache(c: WeekCache): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ ...c, v: CACHE_VERSION }));
  } catch {
    // Hết chỗ: lần sau tải lại.
  }
}
