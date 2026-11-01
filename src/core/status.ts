import { plan } from './formulas';
import type { Day } from './types';

export type DayStatus = 'f' | 't' | 'r' | 'm' | 'n';

// f = tương lai, t = tập xong, r = nghỉ đã báo cáo, m = bỏ buổi, n = chưa báo cáo.
export function dayStatus(day: Day, kg: number, isFuture: boolean): DayStatus {
  if (isFuture) return 'f';
  const p = plan(day, kg);
  // Ngày nghỉ: báo cáo xong thì tính là nghỉ.
  if (p === 0) return day.res != null ? 'r' : 'n';
  // Ngày tập: báo cáo xong là đã tập (giao diện không còn ô đánh dấu hoàn thành
  // riêng, nên chỉ cần có kết quả cuối ngày là coi như hoàn thành).
  if (day.res != null) return 't';
  return 'n';
}
