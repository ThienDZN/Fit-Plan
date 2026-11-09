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
const TIMEOUT_MS = 25_000;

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

/** Chuẩn hoá base URL: bỏ '/' cuối và phần '/chat/completions' nếu người dùng dán cả vào. */
export function endpointOf(baseUrl: string): string {
  const base = baseUrl.trim().replace(/\/+$/, '').replace(/\/chat\/completions$/, '');
  return `${base}/chat/completions`;
}

/**
 * Lời dặn hệ thống: tính cách Nhãn Thần, trí tuệ đã mở và ảnh chụp số liệu.
 * Trí tuệ chưa mở thì phải từ chối, giống não offline.
 */
export function systemPrompt(ctx: OracleContext, unlocked: string[], locked: string[]): string {
  return [
    'Mày là Nhãn Thần — một con mắt ngoài hành tinh trong app FitPlan, theo dõi việc tập gym, ăn uống và học TOEIC của chủ app.',
    'Luôn xưng "tao", gọi người dùng là "mày", giọng khịa, bí ẩn nhưng thật lòng muốn họ tiến bộ. Trả lời tiếng Việt, tối đa 3 câu, không dùng markdown.',
    `Dạng hiện tại: ${ctx.evo.stage.name}. Trí tuệ đã mở: ${unlocked.join('; ')}.`,
    locked.length
      ? `Trí tuệ CHƯA mở (nếu bị hỏi tới thì từ chối, bảo họ tiến hóa mày trước): ${locked.join('; ')}.`
      : 'Mày đã mở toàn bộ trí tuệ.',
    'Số liệu thật hôm nay (chỉ dùng khi trí tuệ tương ứng đã mở, không bịa thêm số):',
    `- Hôm nay: ${ctx.today === 'train' ? 'đã tập' : ctx.today === 'rest' ? 'nhận nghỉ' : 'chưa xác nhận buổi tập'}; giờ: ${ctx.hour}h`,
    `- Chuỗi kỷ luật: ${ctx.streak} ngày; cân: ${ctx.kg} kg, mục tiêu ${ctx.goalKg} kg; tổng đốt ${ctx.totalKcal} kcal, rank ${ctx.rankName}`,
    `- Tuần trước: ${ctx.recap.trained} buổi tập, ${ctx.recap.rested} ngày nghỉ, ${ctx.recap.missed} ngày bỏ trống, đốt ${ctx.recap.burn} kcal`,
    `- TOEIC: ${ctx.words.length} từ trong sổ, pass ${ctx.passed}/${ctx.levels} level The Hacker News, ${ctx.lastWeek} từ test đúng 7 ngày qua`,
    ctx.evo.next
      ? `- Tiến hóa: còn ${ctx.evo.toNext} từ test đúng để thành ${ctx.evo.next.name}${ctx.evo.canEvolve ? ' (đã đủ, nhắc họ bấm Nâng cấp)' : ''}`
      : '- Tiến hóa: đã tối thượng',
    'Không tư vấn y tế nguy hiểm; nếu được hỏi về ăn kiêng cực đoan thì khuyên an toàn.',
  ].join('\n');
}

/** Gửi hội thoại, trả về câu trả lời. Ném lỗi nếu mạng/API hỏng để UI quay về não offline. */
export async function askAi(cfg: AiConfig, messages: ChatMessage[]): Promise<string> {
  const url = endpointOf(cfg.baseUrl);
  const body = { model: cfg.model, messages, max_tokens: 300, temperature: 0.9 };
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.key}` };

  let status: number;
  let data: unknown;
  if (isNative()) {
    // Gọi bằng HTTP gốc của Android: không bị chặn CORS như trong WebView.
    const res = await CapacitorHttp.post({
      url,
      headers,
      data: body,
      connectTimeout: TIMEOUT_MS,
      readTimeout: TIMEOUT_MS,
    });
    status = res.status;
    data = res.data;
  } else {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: ctrl.signal,
      });
      status = res.status;
      data = await res.json().catch(() => null);
    } finally {
      window.clearTimeout(timer);
    }
  }

  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch {
      // giữ nguyên chuỗi
    }
  }
  if (status < 200 || status >= 300) throw new Error(`AI HTTP ${status}`);
  const text = (data as { choices?: { message?: { content?: string } }[] })?.choices?.[0]?.message?.content;
  if (!text || !text.trim()) throw new Error('AI trả về rỗng');
  return text.trim();
}
