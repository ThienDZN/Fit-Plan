import type { BodyPartKey, SegmentRatings } from './types';

/**
 * Đọc số liệu từ văn bản OCR của phiếu đo thành phần cơ thể (kiểu InBody).
 * Hàm thuần: nhận chữ OCR, trả các chỉ số đọc được; chỗ nào không chắc thì bỏ trống để người dùng nhập.
 *
 * Nguyên tắc:
 *  - Mỗi chỉ số có vài "nhãn" (Anh/Việt). Số nằm sau nhãn trên cùng dòng, không có thì ở dòng kế.
 *  - Phiếu thường in thang đo (55 70 85…) cùng dòng: ưu tiên số CÓ phần thập phân, rồi mới tới số nguyên.
 *  - Mọi số phải nằm trong khoảng hợp lý của chỉ số đó, nếu không thì bỏ.
 *  - Ngày/giờ đo lấy từ dòng "Date/Time", để điểm dữ liệu rơi đúng ngày trên biểu đồ.
 */

export interface SheetReading {
  kg?: number;
  smm?: number;
  fatPct?: number;
  bmi?: number;
  bmr?: number;
  /** 'YYYY-MM-DD' */
  date?: string;
  /** 'HH:mm' */
  time?: string;
  seg?: SegmentRatings;
  /** Số chỉ số cơ bản (cân nặng, SMM, %mỡ, BMI, BMR) đọc được. */
  found: number;
}

type Metric = 'kg' | 'smm' | 'fatPct' | 'bmi' | 'bmr';

interface Spec {
  key: Metric;
  label: RegExp;
  /** Dòng chứa mẫu này không phải chỉ số đang tìm. */
  not?: RegExp;
  min: number;
  max: number;
  /** Cho phép số nguyên (BMR) mà không cần phần thập phân. */
  int?: boolean;
}

const SPECS: Spec[] = [
  { key: 'smm', label: /skeletal\s*muscle(\s*mass)?|\bsmm\b|kh[oố]i\s*l[uư][oơ]ng\s*c[oơ]\s*x[uư][oơ]ng|c[oơ]\s*x[uư][oơ]ng/i, min: 8, max: 80 },
  {
    key: 'fatPct',
    label: /percent\s*body\s*fat|body\s*fat\s*(%|percent)|%\s*body\s*fat|\bpbf\b|t[yỷỉ]\s*l[eệ]\s*m[oỡ]|ph[aầ]n\s*tr[aă]m\s*m[oỡ]|t[iỉ]\s*l[eệ]\s*m[oỡ]/i,
    min: 2,
    max: 65,
  },
  { key: 'bmi', label: /\bbmi\b|body\s*mass\s*index|ch[iỉ]\s*s[oố]\s*kh[oố]i\s*c[oơ]\s*th[eể]/i, min: 10, max: 60 },
  {
    key: 'bmr',
    label: /basal\s*metabolic|\bbmr\b|chuy[eể]n\s*h[oó]a\s*c[oơ]\s*b[aả]n|trao\s*[dđ][oổ]i\s*ch[aấ]t\s*c[oơ]\s*b[aả]n/i,
    min: 800,
    max: 4500,
    int: true,
  },
  {
    key: 'kg',
    label: /\bweight\b|body\s*weight|c[aâ]n\s*n[aặ]ng|tr[oọ]ng\s*l[uư][oơ]ng/i,
    not: /muscle|fat|lean|water|mineral|protein|c[oơ]|m[oỡ]|n[uư][oơ]c/i,
    min: 25,
    max: 300,
  },
];

/** Các số trong một đoạn chữ, kèm cờ "có phần thập phân". "1,650" là hàng nghìn; "21,3" là thập phân. */
function numbersIn(text: string): { v: number; dec: boolean }[] {
  const out: { v: number; dec: boolean }[] = [];
  for (const m of text.matchAll(/(\d{1,2},\d{3}|\d+(?:[.,]\d+)?)/g)) {
    const raw = m[1];
    const thousands = /^\d{1,2},\d{3}$/.test(raw);
    const v = Number(thousands ? raw.replace(',', '') : raw.replace(',', '.'));
    if (Number.isFinite(v)) out.push({ v, dec: !thousands && /[.,]\d/.test(raw) });
  }
  return out;
}

function pickValue(text: string, spec: Spec): number | undefined {
  const nums = numbersIn(text).filter((n) => n.v >= spec.min && n.v <= spec.max);
  const withDec = nums.find((n) => n.dec);
  if (withDec) return withDec.v;
  return spec.int ? nums[0]?.v : undefined;
}

/** Cắt đoạn sau nhãn tới nhãn kế tiếp trên cùng dòng (OCR hay ghép nhiều cột vào một dòng). */
function afterLabel(line: string, spec: Spec): string | null {
  const m = spec.label.exec(line);
  if (!m) return null;
  const rest = line.slice(m.index + m[0].length);
  let cut = rest.length;
  for (const other of SPECS) {
    if (other === spec) continue;
    const o = other.label.exec(rest);
    if (o && o.index < cut) cut = o.index;
  }
  return rest.slice(0, cut);
}

function metric(lines: string[], spec: Spec): number | undefined {
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (spec.not?.test(line)) continue;
    const rest = afterLabel(line, spec);
    if (rest == null) continue;
    const here = pickValue(rest, spec);
    if (here != null) return here;
    // Số nằm ở dòng kế (cột giá trị tách khỏi nhãn).
    for (const nextLine of lines.slice(i + 1, i + 3)) {
      if (SPECS.some((s) => s.label.test(nextLine))) break;
      const next = pickValue(nextLine, spec);
      if (next != null) return next;
    }
  }
  return undefined;
}

// ---------------------------------------------------------------------------- Ngày giờ

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

const pad = (n: number) => String(n).padStart(2, '0');

function validDate(y: number, m: number, d: number, now: Date): boolean {
  if (y < 2015 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(y, m - 1, d);
  if (dt.getMonth() !== m - 1) return false;
  // Cho lệch 1 ngày về tương lai (múi giờ), xa hơn thì chắc chắn đọc sai.
  return dt.getTime() <= now.getTime() + 86400000;
}

interface DateHit {
  date: string;
  index: number;
}

function findDates(text: string, now: Date): DateHit[] {
  const hits: DateHit[] = [];
  const push = (y: number, m: number, d: number, index: number) => {
    if (validDate(y, m, d, now)) hits.push({ date: `${y}-${pad(m)}-${pad(d)}`, index });
  };
  // 2026.12.02 / 2026-12-02 / 2026/12/02
  for (const m of text.matchAll(/(?<!\d)(20\d{2})\s*[.\-/]\s*(\d{1,2})\s*[.\-/]\s*(\d{1,2})(?!\d)/g)) {
    push(Number(m[1]), Number(m[2]), Number(m[3]), m.index ?? 0);
  }
  // 02/12/2026 (ngày/tháng; nếu tháng > 12 thì là tháng/ngày)
  for (const m of text.matchAll(/(?<!\d)(\d{1,2})\s*[.\-/]\s*(\d{1,2})\s*[.\-/]\s*(20\d{2})(?!\d)/g)) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    if (b > 12 && a <= 12) push(Number(m[3]), a, b, m.index ?? 0);
    else push(Number(m[3]), b, a, m.index ?? 0);
  }
  // 02 Dec 2026 / Dec 2, 2026
  for (const m of text.matchAll(/(?<!\d)(\d{1,2})\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,?\s*(20\d{2})/gi)) {
    push(Number(m[3]), MONTHS[m[2].toLowerCase()], Number(m[1]), m.index ?? 0);
  }
  for (const m of text.matchAll(/(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*(\d{1,2}),?\s*(20\d{2})/gi)) {
    push(Number(m[3]), MONTHS[m[1].toLowerCase()], Number(m[2]), m.index ?? 0);
  }
  return hits;
}

/** Ngày giờ đo: ưu tiên ngày nằm gần chữ Date/Time/Ngày, rồi tới ngày đầu tiên hợp lệ. */
export function readDateTime(text: string, now: Date = new Date()): { date?: string; time?: string } {
  const hits = findDates(text, now);
  if (hits.length === 0) return {};
  const label = /date|time|ng[aà]y|th[oờ]i\s*gian|test/i;
  const near = hits.find((h) => label.test(text.slice(Math.max(0, h.index - 30), h.index)));
  const hit = near ?? hits[0];
  // Giờ: ngay sau ngày (trong ~16 ký tự), không thì giờ đầu tiên trong phiếu.
  const after = text.slice(hit.index, hit.index + 40);
  const t = /(?<!\d)(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?/i.exec(after) ?? /(?<!\d)(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?/i.exec(text);
  let time: string | undefined;
  if (t) {
    let h = Number(t[1]);
    const mi = Number(t[2]);
    if (t[3]) {
      const pm = t[3].toLowerCase() === 'pm';
      if (pm && h < 12) h += 12;
      if (!pm && h === 12) h = 0;
    }
    if (h <= 23 && mi <= 59) time = `${pad(h)}:${pad(mi)}`;
  }
  return { date: hit.date, time };
}

// ---------------------------------------------------------------------------- Từng phần cơ thể

const SEG_LABELS: { key: BodyPartKey; label: RegExp }[] = [
  { key: 'armR', label: /right\s*arm|r\.?\s*arm|c[aá]nh\s*tay\s*ph[aả]i|tay\s*ph[aả]i/i },
  { key: 'armL', label: /left\s*arm|l\.?\s*arm|c[aá]nh\s*tay\s*tr[aá]i|tay\s*tr[aá]i/i },
  { key: 'trunk', label: /\btrunk\b|th[aâ]n\s*m[iì]nh|\bth[aâ]n\b/i },
  { key: 'legR', label: /right\s*leg|r\.?\s*leg|ch[aâ]n\s*ph[aả]i/i },
  { key: 'legL', label: /left\s*leg|l\.?\s*leg|ch[aâ]n\s*tr[aá]i/i },
];

/** Số phần trăm cuối cùng trên dòng (cột "% so với chuẩn" của InBody), trong khoảng 40–300. */
function lastPercent(line: string): number | undefined {
  const all = [...line.matchAll(/(\d{2,3}(?:[.,]\d)?)\s*%/g)].map((m) => Number(m[1].replace(',', '.')));
  return all.reverse().find((v) => v >= 40 && v <= 300);
}

/**
 * Đánh giá từng phần: dòng "Right Arm … 3.1kg 103.2%". Nhận biết khối "Lean" hoặc "Fat" theo tiêu đề;
 * không có tiêu đề thì khối xuất hiện trước là cơ nạc, khối sau là mỡ (thứ tự thường gặp).
 */
export function readSegments(lines: string[]): SegmentRatings | undefined {
  const out: SegmentRatings = {};
  let section: 'lean' | 'fat' | null = null;
  const seen: Partial<Record<BodyPartKey, number>> = {};
  for (const line of lines) {
    if (/segmental\s*lean|lean\s*analysis|lean\s*body|ph[aâ]n\s*t[ií]ch\s*c[oơ]/i.test(line)) section = 'lean';
    else if (/segmental\s*fat|fat\s*analysis|ph[aâ]n\s*t[ií]ch\s*m[oỡ]/i.test(line)) section = 'fat';
    const seg = SEG_LABELS.find((s) => s.label.test(line));
    if (!seg) continue;
    const pct = lastPercent(line);
    if (pct == null) continue;
    const n = (seen[seg.key] = (seen[seg.key] ?? 0) + 1);
    const kind = section ?? (n === 1 ? 'lean' : 'fat');
    out[seg.key] = { ...out[seg.key], [kind]: pct };
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/** Đọc toàn bộ phiếu. */
export function parseBodySheet(text: string, now: Date = new Date()): SheetReading {
  const lines = text
    .replace(/[|¦]/g, ' ')
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length > 0);
  const res: SheetReading = { found: 0 };
  for (const spec of SPECS) {
    const v = metric(lines, spec);
    if (v != null) {
      res[spec.key] = v;
      res.found++;
    }
  }
  const dt = readDateTime(lines.join('\n'), now);
  if (dt.date) res.date = dt.date;
  if (dt.time) res.time = dt.time;
  const seg = readSegments(lines);
  if (seg) res.seg = seg;
  return res;
}

/** Thời điểm đo (ms) từ ngày và giờ trên phiếu; không có giờ thì lấy 12:00 để không lệch ngày. */
export function measuredAt(date: string, time?: string): number {
  const [y, m, d] = date.split('-').map(Number);
  const [h, mi] = (time ?? '12:00').split(':').map(Number);
  return new Date(y, m - 1, d, h, mi).getTime();
}
