import type { Store, VocabWord } from './types';

/**
 * Nhắc ôn TOEIC đều đặn, kể cả khi người dùng không mở app.
 *
 * Hai lớp thông báo cục bộ (Android):
 *  1. Lặp hằng ngày (`repeats`): 2 khung giờ cố định, câu chung chung. Hệ điều hành tự bắn mỗi
 *     ngày dù app chưa từng mở lại, nên nhắc không bao giờ "hết hạn".
 *  2. Cụ thể 7 ngày tới: 2 khung giờ/ngày, mỗi khung nêu thẳng MỘT từ cần ôn (kèm nghĩa) lấy từ sổ từ vựng,
 *     ưu tiên từ chưa thuộc; có thông báo nhắc bài đọc mới vào đầu tuần.
 * Hàm ở đây thuần: nhận store + ngày, trả danh sách nội dung; lập lịch thật ở native/device.ts.
 */

/** Khung giờ nhắc CỤ THỂ (nêu một từ) mỗi ngày. Cách xa giờ nhắc tập (mặc định 22:20). */
export const STUDY_SLOTS: { hour: number; minute: number }[] = [
  { hour: 8, minute: 30 },
  { hour: 18, minute: 15 },
];

/** Id thông báo ôn TOEIC nằm trong [3e7, 4e7) để không đụng nhắc tập [2e7, 3e7). */
export const STUDY_ID_BASE = 3e7;
export const isStudyId = (id: number): boolean => id >= STUDY_ID_BASE && id < 4e7;

/** Nhắc LẶP hằng ngày, câu chung: vẫn bắn đều dù app chưa mở lại nhiều ngày. */
export const GENERIC_SLOTS: { hour: number; minute: number; body: string }[] = [
  { hour: 12, minute: 40, body: 'Giờ nghỉ trưa rồi: ôn nhanh 5 từ TOEIC chỉ mất 2 phút. Mỗi bài xong còn nhận hiện kim!' },
  { hour: 20, minute: 45, body: 'Trước khi tối ôn lại từ đã học hôm nay nhé: nhắc lại đúng lúc thì nhớ rất lâu.' },
];

/** Thông báo chào bài đọc mới (thứ Hai hằng tuần). */
export const WEEKLY_ARTICLE_LINE = 'Bài đọc The Hacker News tuần mới đã sẵn sàng: mở app đọc ý chính và làm bài nhận hiện kim.';

export interface StudyNote {
  /** Chỉ số khung giờ trong STUDY_SLOTS. */
  slot: number;
  /** Số ngày kể từ hôm nay (0 = hôm nay). */
  dayOffset: number;
  body: string;
}

const lcKey = (w: VocabWord) => w.en.toLowerCase();

/**
 * Từ cần ôn trước: chưa thuộc (mới thêm gần đây xếp trước), rồi mới tới từ đã thuộc lâu nhất.
 */
export function dueWords(words: VocabWord[], mastered: Record<string, number>): VocabWord[] {
  const fresh = words.filter((w) => !mastered[lcKey(w)]).sort((a, b) => b.ts - a.ts);
  const known = words.filter((w) => mastered[lcKey(w)]).sort((a, b) => (mastered[lcKey(a)] ?? 0) - (mastered[lcKey(b)] ?? 0));
  return [...fresh, ...known];
}

/** Một câu nhắc nêu từ cụ thể: kiểm tra trí nhớ trước, đáp án ngay trong câu. */
export function wordLine(w: VocabWord, variant: number): string {
  const pos = w.pos ? ` (${w.pos})` : '';
  switch (variant % 3) {
    case 0:
      return `Từ “${w.en}”${pos} nghĩa là gì? Đáp án: ${w.vi}. Mở app ôn thêm vài từ nhé!`;
    case 1:
      return `Nhớ lại nhé: ${w.en}${w.ipa ? ` ${w.ipa}` : ''} = ${w.vi}. Làm nhanh một lượt ôn để nhớ lâu hơn.`;
    default:
      return `Ôn từ vựng: “${w.vi}” trong tiếng Anh là gì? Đáp án: ${w.en}. Mở app thử sức!`;
  }
}

/**
 * Nội dung nhắc cụ thể cho `days` ngày tới. Ngày nào cũng có đủ khung giờ; từ lấy lần lượt từ
 * danh sách cần ôn (quay vòng nếu ít từ). Không có từ nào thì trả rỗng (đã có lớp lặp chung).
 */
export function planStudyNotes(store: Pick<Store, 'toeicWords' | 'mastered'>, days = 7): StudyNote[] {
  const list = dueWords(store.toeicWords ?? [], store.mastered ?? {});
  if (list.length === 0) return [];
  const notes: StudyNote[] = [];
  let i = 0;
  for (let d = 0; d < days; d++) {
    for (let s = 0; s < STUDY_SLOTS.length; s++) {
      notes.push({ slot: s, dayOffset: d, body: wordLine(list[i % list.length], i + d) });
      i++;
    }
  }
  return notes;
}
