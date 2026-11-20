import { CapacitorHttp } from '@capacitor/core';
import { BiometryType, NativeBiometric } from '@capgo/capacitor-native-biometric';
import type { OracleContext } from '../core/oracle';
import { isNative } from './device';

/**
 * Gọi API chat tương thích OpenAI (POST {base}/chat/completions).
 *
 * API key KHÔNG nằm trong store: lưu riêng trong localStorage của máy để
 * không bị lọt vào file Xuất JSON / sao lưu tự động.
 */
const KEY_STORAGE = 'fitplan.aiKey';
/** Khoá lưu trong kho bảo mật Android (Keystore). */
const SECURE_KEY = 'fitplan.aiKey';
export const DEFAULT_AI_BASE = 'https://api.openai.com/v1';
export const DEFAULT_AI_MODEL = 'gpt-4o-mini';
/** Nối tới máy chủ tối đa 15 giây; chờ câu trả lời tối đa 45 giây (dịch vụ chậm lúc cao điểm). */
const CONNECT_MS = 15_000;
const TIMEOUT_MS = 45_000;
/** Lỗi chập chờn (mạng, 5xx, 429, trả về rỗng) thì thử lại: tổng tối đa 3 lần. */
const RETRY_DELAYS_MS = [1_200, 3_000];

function readLocal(): string {
  try {
    return localStorage.getItem(KEY_STORAGE) ?? '';
  } catch {
    return '';
  }
}

function removeLocal() {
  try {
    localStorage.removeItem(KEY_STORAGE);
  } catch {
    // bỏ qua
  }
}

/**
 * Đọc API key. Trên Android key nằm trong kho bảo mật (mã hoá bằng Keystore);
 * bản cũ lưu ở localStorage thì chuyển sang kho bảo mật rồi xoá bản thường.
 * Trên web chỉ có localStorage.
 */
export async function loadAiKey(): Promise<string> {
  if (!isNative()) return readLocal();
  const legacy = readLocal();
  if (legacy) {
    await NativeBiometric.setData({ key: SECURE_KEY, value: legacy });
    removeLocal();
    return legacy;
  }
  try {
    return (await NativeBiometric.getData({ key: SECURE_KEY })).value ?? '';
  } catch {
    return '';
  }
}

export async function saveAiKey(key: string): Promise<void> {
  const k = key.trim();
  if (!isNative()) {
    try {
      if (k) localStorage.setItem(KEY_STORAGE, k);
      else removeLocal();
    } catch {
      // Không lưu được thì chat dùng não offline.
    }
    return;
  }
  if (k) await NativeBiometric.setData({ key: SECURE_KEY, value: k });
  else await NativeBiometric.deleteData({ key: SECURE_KEY }).catch(() => {});
}

export type UnlockResult = 'ok' | 'cancelled' | 'web';

/**
 * Xác thực bằng vân tay trước khi cho xem/sửa cấu hình AI.
 * Máy chưa cài vân tay thì cho dùng mã PIN/hình vẽ khoá màn hình thay thế.
 */
export async function unlockWithBiometric(title: string, subtitle: string): Promise<UnlockResult> {
  if (!isNative()) return 'web';
  const avail = await NativeBiometric.isAvailable().catch(() => null);
  try {
    await NativeBiometric.verifyIdentity({
      title,
      subtitle,
      negativeButtonText: 'Huỷ',
      maxAttempts: 5,
      allowedBiometryTypes: avail?.isAvailable
        ? [BiometryType.FINGERPRINT, BiometryType.FACE_AUTHENTICATION]
        : [BiometryType.DEVICE_CREDENTIAL],
    });
    return 'ok';
  } catch {
    return 'cancelled';
  }
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AiConfig {
  baseUrl: string;
  model: string;
  key: string;
}

/** Nhà cung cấp chọn nhanh trong Cài đặt. */
export const AI_PRESETS = [
  { id: 'vilao', label: 'Vilao', baseUrl: 'https://api.vilao.ai/v1' },
  { id: 'openai', label: 'OpenAI', baseUrl: 'https://api.openai.com/v1' },
  { id: 'openrouter', label: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1' },
] as const;

/**
 * Làm sạch key dán từ web/tin nhắn: bỏ khoảng trắng, xuống dòng, dấu
 * nháy, chữ "Bearer " hay "API key:" dính kèm.
 */
export function normalizeKey(raw: string): string {
  return raw
    .replace(/[\s​ ]+/g, ' ')
    .trim()
    .replace(/^(api[\s_-]?key|key|token)\s*[:=]\s*/i, '')
    .replace(/^bearer\s+/i, '')
    .replace(/^["'`“”‘’]+|["'`“”‘’]+$/g, '')
    .replace(/\s+/g, '');
}

/**
 * Chuẩn hoá base URL: thêm https:// nếu thiếu, bỏ '/' cuối và phần
 * '/chat/completions' nếu dán cả vào; với Vilao/OpenAI tự thêm '/v1'.
 */
export function normalizeBase(raw: string): string {
  let base = raw.trim().replace(/\s+/g, '');
  if (!base) return '';
  if (!/^https?:\/\//i.test(base)) base = `https://${base}`;
  base = base.replace(/\/+$/, '').replace(/\/chat\/completions$/, '').replace(/\/models$/, '');
  if (/^https:\/\/api\.(vilao\.ai|openai\.com)$/i.test(base)) base += '/v1';
  return base;
}

export function endpointOf(baseUrl: string): string {
  return `${normalizeBase(baseUrl)}/chat/completions`;
}

/** Lỗi gọi AI kèm mã HTTP để báo người dùng đúng nguyên nhân. */
export type AiErrorKind = 'key' | 'model' | 'quota' | 'url' | 'network' | 'server' | 'empty';

export class AiError extends Error {
  readonly kind: AiErrorKind;
  readonly status: number;
  readonly detail: string;
  constructor(kind: AiErrorKind, status: number, detail: string) {
    super(`AI ${kind} (${status}) ${detail}`);
    this.kind = kind;
    this.status = status;
    this.detail = detail;
  }
}

function errorKind(status: number, detail: string): AiErrorKind {
  const d = detail.toLowerCase();
  if (status === 401) return 'key';
  if (status === 402 || status === 429 || /quota|balance|credit|insufficient|limit/.test(d)) return 'quota';
  if (status === 403 && /model|subscrib|permission|not allowed|access/.test(d)) return 'model';
  if (status === 403) return 'key';
  if (/model/.test(d) && (status === 400 || status === 404)) return 'model';
  if (status === 404) return 'url';
  return 'server';
}

async function request(method: 'GET' | 'POST', url: string, key: string, body?: unknown) {
  const headers: Record<string, string> = { Authorization: `Bearer ${key}`, Accept: 'application/json' };
  if (body) headers['Content-Type'] = 'application/json';
  let status: number;
  let data: unknown;
  try {
    if (isNative()) {
      // HTTP gốc của Android: không bị chặn CORS như trong WebView.
      const res = await CapacitorHttp.request({
        method,
        url,
        headers,
        data: body,
        connectTimeout: CONNECT_MS,
        readTimeout: TIMEOUT_MS,
      });
      status = res.status;
      data = res.data;
    } else {
      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), TIMEOUT_MS);
      try {
        const res = await fetch(url, {
          method,
          headers,
          body: body ? JSON.stringify(body) : undefined,
          signal: ctrl.signal,
        });
        status = res.status;
        data = await res.text();
      } finally {
        window.clearTimeout(timer);
      }
    }
  } catch (e) {
    throw new AiError('network', 0, e instanceof Error ? e.message : String(e));
  }
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch {
      // giữ nguyên chuỗi
    }
  }
  if (status < 200 || status >= 300) {
    const err = data as { error?: { message?: string } | string; message?: string } | string | null;
    const detail =
      typeof err === 'string'
        ? err.slice(0, 200)
        : typeof err?.error === 'string'
          ? err.error
          : (err?.error?.message ?? err?.message ?? '');
    throw new AiError(errorKind(status, detail), status, detail);
  }
  return data;
}

/**
 * Lời dặn hệ thống: tính cách Nhãn Thần, trí tuệ đã mở và ảnh chụp số liệu.
 * Trí tuệ chưa mở thì phải từ chối, giống não offline.
 */
export function systemPrompt(ctx: OracleContext, unlocked: string[], locked: string[]): string {
  return [
    'Mày là Nhãn Thần — một con mắt ngoài hành tinh sống trong app FitPlan của người dùng. Mày có trí tò mò, hiểu biết rộng và nói chuyện được về mọi chủ đề như một người bạn thông minh.',
    'Giọng: xưng "tao", gọi người dùng là "mày", hơi bí ẩn, hài hước, thỉnh thoảng cà khịa nhẹ nhưng không cay độc. Trả lời tiếng Việt tự nhiên, thường 1–4 câu, không dùng markdown.',
    'QUAN TRỌNG: trả lời đúng điều người dùng đang hỏi. Họ hỏi chuyện gì (đời sống, kiến thức, cảm xúc, tán gẫu…) thì nói về chuyện đó. KHÔNG tự lái câu chuyện về tập gym, ăn kiêng, calo hay TOEIC; KHÔNG kết thúc câu bằng lời nhắc đi tập. Chỉ nhắc tới việc tập luyện/học khi người dùng hỏi tới hoặc thật sự liên quan.',
    'Đổi cách mở câu và cách khịa mỗi lần, đừng lặp lại cùng một kiểu câu. Không biết thì nói không biết, không bịa.',
    `Dạng hiện tại: ${ctx.evo.stage.name}. Năng lực về dữ liệu app đã mở: ${unlocked.join('; ')}.`,
    locked.length
      ? `Năng lực dữ liệu app CHƯA mở: ${locked.join('; ')}. Chỉ khi người dùng hỏi đúng các việc này (ví dụ đố từ trong sổ, đọc số liệu chuỗi/cân nặng, mẹo TOEIC, dự báo, báo cáo tuần) thì từ chối và bảo họ tiến hóa mày trước. Chuyện khác vẫn trả lời bình thường.`
      : 'Mày đã mở toàn bộ năng lực.',
    'Dữ liệu app (CHỈ dùng khi người dùng hỏi về chúng, không tự đem ra; không bịa số):',
    `- Hôm nay: ${ctx.today === 'train' ? 'đã tập' : ctx.today === 'rest' ? 'nhận nghỉ' : 'chưa xác nhận buổi tập'}; giờ: ${ctx.hour}h`,
    `- Chuỗi kỷ luật: ${ctx.streak} ngày; cân: ${ctx.kg} kg, mục tiêu ${ctx.goalKg} kg; tổng đốt ${ctx.totalKcal} kcal, rank ${ctx.rankName}`,
    `- Tuần trước: ${ctx.recap.trained} buổi tập, ${ctx.recap.rested} ngày nghỉ, ${ctx.recap.missed} ngày bỏ trống, đốt ${ctx.recap.burn} kcal`,
    `- TOEIC: ${ctx.words.length} từ trong sổ, pass ${ctx.passed}/${ctx.levels} level The Hacker News, ${ctx.lastWeek} hiện kim kiếm được 7 ngày qua`,
    ctx.evo.next
      ? `- Tiến hóa: còn thiếu ${ctx.evo.toNext} hiện kim không gian để thành ${ctx.evo.next.name}${ctx.evo.canEvolve ? ' (đã đủ hiện kim, có thể bấm Nâng cấp ở tab Nhãn Thần)' : ''}`
      : '- Tiến hóa: đã tối thượng',
    'Không tư vấn y tế nguy hiểm; nếu được hỏi về ăn kiêng cực đoan thì khuyên an toàn.',
  ].join('\n');
}

/** Lỗi có thể tự hết nếu thử lại (khác với key sai, model chưa đăng ký, sai URL). */
export function isTransient(e: unknown): boolean {
  if (!(e instanceof AiError)) return true;
  return e.kind === 'network' || e.kind === 'server' || e.kind === 'empty' || e.status === 429;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Trần token cho một câu trả lời. Tiếng Việt tốn token hơn tiếng Anh nhiều,
 * và model có "suy nghĩ" còn tiêu token vào phần suy nghĩ, nên 300 như bản
 * cũ hay bị cắt ngang câu.
 */
const MAX_TOKENS = 1024;

/**
 * Câu trả lời bị cắt vì chạm trần token: bỏ đoạn dở dang sau dấu kết câu
 * cuối cùng để không hiện chữ cụt. Không có dấu kết câu nào thì thêm "…".
 */
export function trimCut(text: string): string {
  const t = text.trimEnd();
  const m = t.match(/^[\s\S]*[.!?…](?=["'”’)\]]*(\s|$))["'”’)\]]*/);
  if (m && m[0].length >= t.length * 0.4) return m[0];
  return `${t.replace(/[\s,;:—-]+$/, '')}…`;
}

async function askOnce(cfg: AiConfig, messages: ChatMessage[]): Promise<string> {
  const data = await request('POST', endpointOf(cfg.baseUrl), normalizeKey(cfg.key), {
    model: cfg.model.trim(),
    messages,
    max_tokens: MAX_TOKENS,
    temperature: 0.9,
  });
  const choice = (data as { choices?: { message?: { content?: string }; finish_reason?: string }[] })
    ?.choices?.[0];
  const text = choice?.message?.content;
  if (!text || !text.trim()) throw new AiError('empty', 200, '');
  return choice?.finish_reason === 'length' ? trimCut(text.trim()) : text.trim();
}

/**
 * Gửi hội thoại, trả về câu trả lời. Dịch vụ chập chờn thì tự thử lại
 * (chờ 1,2 giây rồi 3 giây, có lệch ngẫu nhiên). Lỗi không tự hết (key sai,
 * model chưa đăng ký…) thì báo ngay. Ném AiError để UI báo đúng nguyên nhân.
 */
export async function askAi(
  cfg: AiConfig,
  messages: ChatMessage[],
  onRetry?: (attempt: number) => void,
): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await askOnce(cfg, messages);
    } catch (e) {
      const delay = RETRY_DELAYS_MS[attempt];
      if (delay == null || !isTransient(e)) throw e;
      onRetry?.(attempt + 2);
      await sleep(delay + Math.random() * 400);
    }
  }
}

/** Danh sách model mà key được dùng (GET {base}/models). Rỗng nếu dịch vụ không hỗ trợ. */
export async function listModels(baseUrl: string, key: string): Promise<string[]> {
  const data = await request('GET', `${normalizeBase(baseUrl)}/models`, normalizeKey(key));
  const list = (data as { data?: { id?: string }[] })?.data ?? [];
  return list
    .map((m) => m.id ?? '')
    .filter(Boolean)
    .sort();
}

/** Gửi một câu thử để kiểm tra Base URL + key + model. */
export async function testAi(cfg: AiConfig, onRetry?: (attempt: number) => void): Promise<void> {
  await askAi(cfg, [{ role: 'user', content: 'Trả lời đúng một từ: OK' }], onRetry);
}

/**
 * Gọi AI một lần để lấy kết quả dài (vd. soạn bài đọc dạng JSON): nhiều
 * token hơn chat, nhiệt độ thấp để bám sát yêu cầu. Không cắt câu.
 */
export async function askAiLong(cfg: AiConfig, messages: ChatMessage[], maxTokens = 3000): Promise<string> {
  const data = await request('POST', endpointOf(cfg.baseUrl), normalizeKey(cfg.key), {
    model: cfg.model.trim(),
    messages,
    max_tokens: maxTokens,
    temperature: 0.3,
  });
  const text = (data as { choices?: { message?: { content?: string } }[] })?.choices?.[0]?.message?.content;
  if (!text || !text.trim()) throw new AiError('empty', 200, '');
  return text.trim();
}

/** Bản chạy local (vite dev): đổi link The Hacker News sang proxy của dev server để tránh CORS. */
function devProxy(url: string): string {
  if (!import.meta.env.DEV) return url;
  if (url.startsWith('https://feeds.feedburner.com/TheHackersNews')) return '/__thn/feed';
  if (url.startsWith('https://thehackernews.com/')) return `/__thn/site${url.slice('https://thehackernews.com'.length)}`;
  return url;
}

/** Tải một trang web dạng chữ: app Android dùng HTTP gốc (không bị CORS), web dùng fetch. */
export async function fetchText(url: string, timeoutMs = 20_000): Promise<string> {
  if (isNative()) {
    const res = await CapacitorHttp.request({
      method: 'GET',
      url,
      headers: { Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' },
      responseType: 'text',
      connectTimeout: CONNECT_MS,
      readTimeout: timeoutMs,
    });
    if (res.status < 200 || res.status >= 300) throw new Error(`HTTP ${res.status}`);
    return typeof res.data === 'string' ? res.data : String(res.data ?? '');
  }
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(devProxy(url), { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    window.clearTimeout(timer);
  }
}
