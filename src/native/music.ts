import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { isNative } from './device';

/**
 * Nhạc tập: người dùng tự thêm file nhạc, mỗi lần bấm phát thì xáo trộn.
 *
 * - App Android: plugin gốc `FitMusic` (MusicPlugin.java) chép file vào bộ
 *   nhớ riêng của app và phát bằng MediaPlayer trong foreground service,
 *   nên vẫn phát khi tắt màn hình; điều khiển ở thanh thông báo.
 * - Bản web: file lưu trong IndexedDB, phát bằng thẻ <audio>.
 */
export interface Track {
  id: string;
  name: string;
  /** Đường dẫn file trong bộ nhớ app (chỉ bản Android). */
  path?: string;
}

export interface MusicState {
  /** Đang có danh sách phát (kể cả đang tạm dừng). */
  active: boolean;
  playing: boolean;
  title: string;
  index: number;
  count: number;
}

export const IDLE: MusicState = { active: false, playing: false, title: '', index: 0, count: 0 };

const LIST_KEY = 'fitplan.music';

interface NativeMusic {
  pick(): Promise<{ tracks: { id: string; name: string; path: string }[] }>;
  remove(o: { path: string }): Promise<void>;
  play(o: { tracks: { path: string; title: string }[] }): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  next(): Promise<void>;
  prev(): Promise<void>;
  stop(): Promise<void>;
  getState(): Promise<MusicState>;
  addListener(event: 'state', cb: (s: MusicState) => void): Promise<PluginListenerHandle>;
}

const FitMusic = registerPlugin<NativeMusic>('FitMusic');

/** Xáo trộn Fisher–Yates (trả về mảng mới). */
export function shuffle<T>(list: readonly T[], rand: () => number = Math.random): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function listTracks(): Track[] {
  try {
    const raw = JSON.parse(localStorage.getItem(LIST_KEY) ?? '[]') as Track[];
    return Array.isArray(raw) ? raw.filter((t) => t && typeof t.id === 'string') : [];
  } catch {
    return [];
  }
}

function saveTracks(list: Track[]) {
  try {
    localStorage.setItem(LIST_KEY, JSON.stringify(list));
  } catch {
    // Hết chỗ: danh sách không được lưu, lần sau mở lại sẽ thiếu bài.
  }
}

/** Bỏ đuôi file và gạch dưới cho tên bài dễ đọc. */
export function prettyName(file: string): string {
  return file.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_]+/g, ' ').trim() || file;
}

// ---------- IndexedDB cho bản web ----------

const DB = 'fitplan-music';
const STORE = 'files';

function db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idb<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  return new Promise((resolve, reject) => {
    const req = fn(d.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function pickFilesWeb(): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'audio/*';
    input.multiple = true;
    input.onchange = () => resolve(Array.from(input.files ?? []));
    input.click();
  });
}

// ---------- Trình phát web ----------

let audio: HTMLAudioElement | null = null;
let queue: Track[] = [];
let pos = 0;
let objectUrl = '';
let failStreak = 0;
const listeners = new Set<(s: MusicState) => void>();
let webState: MusicState = IDLE;

function emitWeb(patch: Partial<MusicState>) {
  webState = { ...webState, ...patch };
  listeners.forEach((l) => l(webState));
}

async function loadWeb(i: number) {
  if (!audio || queue.length === 0) return;
  pos = ((i % queue.length) + queue.length) % queue.length;
  const t = queue[pos];
  const blob = await idb<Blob | undefined>('readonly', (s) => s.get(t.id) as IDBRequest<Blob | undefined>);
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = blob ? URL.createObjectURL(blob) : '';
  audio.src = objectUrl;
  emitWeb({ active: true, title: t.name, index: pos, count: queue.length });
  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: t.name, artist: 'FitPlan' });
  }
  try {
    await audio.play();
    failStreak = 0;
  } catch {
    // File hỏng / không hỗ trợ: bỏ qua sang bài sau, trừ khi bài nào cũng lỗi.
    if (++failStreak < queue.length) void loadWeb(pos + 1);
    else emitWeb({ playing: false });
  }
}

function ensureAudio(): HTMLAudioElement {
  if (audio) return audio;
  audio = new Audio();
  audio.addEventListener('play', () => emitWeb({ playing: true }));
  audio.addEventListener('pause', () => emitWeb({ playing: false }));
  audio.addEventListener('ended', () => {
    // Hết danh sách thì xáo lại và phát tiếp.
    if (pos + 1 >= queue.length) {
      queue = shuffle(queue);
      void loadWeb(0);
    } else void loadWeb(pos + 1);
  });
  if ('mediaSession' in navigator) {
    navigator.mediaSession.setActionHandler('nexttrack', () => void loadWeb(pos + 1));
    navigator.mediaSession.setActionHandler('previoustrack', () => void loadWeb(pos - 1));
    navigator.mediaSession.setActionHandler('play', () => void audio?.play());
    navigator.mediaSession.setActionHandler('pause', () => audio?.pause());
  }
  return audio;
}

// ---------- API chung ----------

export async function addTracks(): Promise<Track[]> {
  const list = listTracks();
  let added: Track[] = [];
  if (isNative()) {
    added = (await FitMusic.pick()).tracks.map((t) => ({ id: t.id, name: prettyName(t.name), path: t.path }));
  } else {
    const files = await pickFilesWeb();
    for (const f of files) {
      const id = `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
      await idb('readwrite', (s) => s.put(f, id));
      added.push({ id, name: prettyName(f.name) });
    }
  }
  const next = [...list, ...added];
  saveTracks(next);
  return next;
}

export async function removeTrack(id: string): Promise<Track[]> {
  const list = listTracks();
  const t = list.find((x) => x.id === id);
  if (t?.path && isNative()) await FitMusic.remove({ path: t.path }).catch(() => {});
  if (!isNative()) await idb('readwrite', (s) => s.delete(id)).catch(() => {});
  const next = list.filter((x) => x.id !== id);
  saveTracks(next);
  return next;
}

/** Phát toàn bộ danh sách theo thứ tự xáo trộn mới. */
export async function playShuffled(tracks: Track[]): Promise<void> {
  if (tracks.length === 0) return;
  const order = shuffle(tracks);
  if (isNative()) {
    await FitMusic.play({ tracks: order.filter((t) => t.path).map((t) => ({ path: t.path!, title: t.name })) });
    return;
  }
  ensureAudio();
  queue = order;
  failStreak = 0;
  await loadWeb(0);
}

export async function pauseMusic() {
  if (isNative()) return FitMusic.pause();
  audio?.pause();
}

export async function resumeMusic() {
  if (isNative()) return FitMusic.resume();
  await audio?.play().catch(() => {});
}

export async function nextTrack() {
  if (isNative()) return FitMusic.next();
  await loadWeb(pos + 1);
}

export async function prevTrack() {
  if (isNative()) return FitMusic.prev();
  await loadWeb(pos - 1);
}

export async function stopMusic() {
  if (isNative()) return FitMusic.stop();
  audio?.pause();
  if (audio) audio.removeAttribute('src');
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = '';
  queue = [];
  emitWeb(IDLE);
}

/** Theo dõi trạng thái phát; trả về hàm huỷ. */
export function onMusicState(cb: (s: MusicState) => void): () => void {
  if (isNative()) {
    let handle: PluginListenerHandle | null = null;
    let alive = true;
    FitMusic.getState()
      .then((s) => alive && cb(s))
      .catch(() => {});
    void FitMusic.addListener('state', cb).then((h) => {
      if (alive) handle = h;
      else void h.remove();
    });
    return () => {
      alive = false;
      void handle?.remove();
    };
  }
  listeners.add(cb);
  cb(webState);
  return () => {
    listeners.delete(cb);
  };
}
