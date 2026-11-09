import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications';
import { addDays } from '../core/dates';
import { dayKind } from '../core/summary';
import type { Store } from '../core/types';
import { STR } from '../strings';

/** Chạy trong app Android (Capacitor) chứ không phải trình duyệt. */
export const isNative = (): boolean => Capacitor.isNativePlatform();

/** Id thông báo = ngày dạng số (20261109), nằm trong khoảng [2e7, 3e7). */
const notifyId = (dateKey: string): number => Number(dateKey.replaceAll('-', ''));
const REMIND_DAYS = 7;

/**
 * Lên lịch nhắc tập cho 7 ngày tới, lúc `settings.alarm`, chỉ những ngày
 * chưa xác nhận buổi tập. Gọi lại mỗi khi store đổi để huỷ nhắc của ngày
 * vừa xác nhận.
 */
export async function scheduleReminders(store: Store, todayKey: string, now = new Date()): Promise<void> {
  if (!isNative()) return;
  const pending = (await LocalNotifications.getPending()).notifications.filter(
    (n) => n.id >= 2e7 && n.id < 3e7,
  );
  if (pending.length) {
    await LocalNotifications.cancel({ notifications: pending.map((n) => ({ id: n.id })) });
  }
  if (!store.settings.remind) return;

  const [hh, mm] = (store.settings.alarm || '20:00').split(':').map(Number);
  const lines = STR.mascot.late;
  const list: LocalNotificationSchema[] = [];
  for (let i = 0; i < REMIND_DAYS; i++) {
    const key = addDays(todayKey, i);
    if (dayKind(store.days[key]) !== 'none') continue;
    const [y, m, d] = key.split('-').map(Number);
    const at = new Date(y, m - 1, d, hh, mm);
    if (at <= now) continue;
    list.push({
      id: notifyId(key),
      title: STR.notify.title,
      body: lines[i % lines.length],
      schedule: { at, allowWhileIdle: true },
    });
  }
  if (list.length) await LocalNotifications.schedule({ notifications: list });
}

/** Xin quyền thông báo (Android 13+). Trả true nếu được phép. */
export async function requestNotifyPermission(): Promise<boolean> {
  if (!isNative()) return false;
  return (await LocalNotifications.requestPermissions()).display === 'granted';
}

const BACKUP_DIR = 'FitPlan';
const KEEP_BACKUPS = 4;

/** Ghi store ra Documents/FitPlan/fitplan-<ngày>.json, giữ 4 bản mới nhất. Trả về đường dẫn hiển thị. */
export async function writeBackup(store: Store, dateKey: string): Promise<string> {
  const name = `fitplan-${dateKey}.json`;
  await Filesystem.writeFile({
    path: `${BACKUP_DIR}/${name}`,
    data: JSON.stringify(store),
    directory: Directory.Documents,
    encoding: Encoding.UTF8,
    recursive: true,
  });
  const { files } = await Filesystem.readdir({ path: BACKUP_DIR, directory: Directory.Documents });
  const old = files
    .map((f) => f.name)
    .filter((n) => /^fitplan-\d{4}-\d\d-\d\d\.json$/.test(n))
    .sort()
    .slice(0, -KEEP_BACKUPS);
  for (const n of old) {
    await Filesystem.deleteFile({ path: `${BACKUP_DIR}/${n}`, directory: Directory.Documents });
  }
  return `Documents/${BACKUP_DIR}/${name}`;
}

/** Đã bật tự sao lưu và bản gần nhất cũ hơn 7 ngày. */
export function backupDue(store: Store, todayKey: string): boolean {
  const last = store.settings.lastBackup;
  return !!store.settings.autoBackup && (!last || addDays(last, 7) <= todayKey);
}

/** Mở link ngoài: trên app dùng trình duyệt trong app, trên web mở tab mới. */
export async function openExternal(url: string): Promise<void> {
  if (isNative()) {
    await Browser.open({ url, toolbarColor: '#0f0725', presentationStyle: 'popover' });
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}
