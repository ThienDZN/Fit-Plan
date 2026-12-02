/**
 * Nhận chữ (OCR) từ ảnh phiếu đo, chạy HOÀN TOÀN TRÊN MÁY (Tesseract.js, WebAssembly):
 * không gửi ảnh ra ngoài, không cần mạng. Worker, lõi và dữ liệu tiếng Anh đã đóng gói sẵn
 * trong public/ocr (Apache-2.0). Thư viện chỉ nạp khi người dùng bấm chụp/chọn ảnh.
 *
 * Quy trình: ảnh → thu nhỏ/phóng cho đủ nét → xám + kéo giãn tương phản → OCR theo từng dòng
 * (chế độ khối đồng nhất, giữ cột "nhãn … số" trên cùng một dòng).
 */
import type { Worker as TessWorker } from 'tesseract.js';

const BASE = import.meta.env.BASE_URL;
const abs = (file: string) => new URL(`${BASE}ocr/${file}`, document.baseURI).href;

/** Cạnh dài tối đa/tối thiểu khi đưa vào OCR (px): quá nhỏ thì chữ mờ, quá lớn thì chậm và tốn RAM. */
const MAX_SIDE = 2400;
const MIN_SIDE = 1500;
/** Worker nhàn rỗi quá lâu thì giải phóng (RAM ~100 MB). */
const IDLE_MS = 90_000;

let workerPromise: Promise<TessWorker> | null = null;
let idleTimer = 0;
let onProgress: ((p: number, status: string) => void) | null = null;

async function getWorker(): Promise<TessWorker> {
  window.clearTimeout(idleTimer);
  workerPromise ??= import('tesseract.js').then(({ createWorker, OEM }) =>
    createWorker('eng', OEM.LSTM_ONLY, {
      workerPath: abs('worker.min.js'),
      // Đường dẫn tới đúng một file .js: lõi không SIMD, chạy được trên mọi điện thoại.
      corePath: abs('tesseract-core-lstm.wasm.js'),
      langPath: abs(''),
      workerBlobURL: false,
      logger: (m) => onProgress?.(m.progress ?? 0, m.status ?? ''),
    }),
  );
  return workerPromise;
}

/** Giải phóng worker ngay (gọi khi đóng form). */
export async function disposeOcr(): Promise<void> {
  window.clearTimeout(idleTimer);
  const p = workerPromise;
  workerPromise = null;
  if (p) await (await p).terminate().catch(() => undefined);
}

function armIdle() {
  window.clearTimeout(idleTimer);
  idleTimer = window.setTimeout(() => void disposeOcr(), IDLE_MS);
}

/** Vẽ ảnh vào canvas vừa kích thước, chuyển xám và kéo giãn tương phản (cắt 1% sáng/tối nhất). */
export async function preprocess(file: Blob): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(MAX_SIDE / Math.max(bmp.width, bmp.height), Math.max(1, MIN_SIDE / Math.max(bmp.width, bmp.height)));
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  if (!g) throw new Error('canvas');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, w, h);
  g.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  const hist = new Uint32Array(256);
  for (let i = 0; i < d.length; i += 4) {
    const y = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;
    d[i] = d[i + 1] = d[i + 2] = y;
    hist[y | 0]++;
  }
  const total = w * h;
  let lo = 0;
  let acc = 0;
  while (lo < 255 && (acc += hist[lo]) < total * 0.01) lo++;
  let hi = 255;
  acc = 0;
  while (hi > 0 && (acc += hist[hi]) < total * 0.01) hi--;
  const span = Math.max(1, hi - lo);
  for (let i = 0; i < d.length; i += 4) {
    const v = Math.max(0, Math.min(255, ((d[i] - lo) * 255) / span));
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  g.putImageData(img, 0, 0);
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('toBlob'))), 'image/png'));
}

/**
 * Đọc chữ từ ảnh. Chạy chế độ "khối đồng nhất" (giữ dòng); `enough(text)` trả true thì dừng,
 * không thì thử thêm chế độ tự phân tích bố cục và ghép hai kết quả.
 */
export async function ocrImage(
  file: Blob,
  opts: { onProgress?: (p: number, status: string) => void; enough?: (text: string) => boolean } = {},
): Promise<string> {
  onProgress = opts.onProgress ?? null;
  try {
    const worker = await getWorker();
    const img = await preprocess(file);
    await worker.setParameters({ tessedit_pageseg_mode: '6' as never, preserve_interword_spaces: '1' });
    let text = (await worker.recognize(img)).data.text ?? '';
    if (!opts.enough?.(text)) {
      await worker.setParameters({ tessedit_pageseg_mode: '3' as never });
      text += `\n${(await worker.recognize(img)).data.text ?? ''}`;
    }
    return text;
  } finally {
    onProgress = null;
    armIdle();
  }
}
