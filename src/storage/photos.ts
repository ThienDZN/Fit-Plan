/**
 * Ảnh tiến độ lưu trong IndexedDB NGAY TRÊN MÁY, không tải lên đâu cả.
 *
 * Không dùng thư viện: chỉ cần một object store đơn giản nên viết tay
 * cho nhẹ bundle và kiểm soát được lỗi.
 *
 * Ảnh là File/Blob, không lọt vào localStorage vì localStorage chỉ
 * chứa được chuỗi và giới hạn ~5 MB.
 */

const DB_NAME = 'fitplan-photos';
const STORE = 'photos';
const VERSION = 1;

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Máy không hỗ trợ IndexedDB'));
      return;
    }
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Không mở được IndexedDB'));
  });
}

export interface PhotoRecord {
  id: string;
  /** Khoá ngày 'YYYY-MM-DD' của lần đo. */
  date: string;
  blob: Blob;
  ts: number;
}

/** Lưu một ảnh, trả về id để gắn vào Measurement.photoId. */
export async function savePhoto(date: string, file: Blob): Promise<string> {
  const db = await open();
  const id = `p-${date}-${Date.now().toString(36)}`;
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put({ id, date, blob: file, ts: Date.now() } satisfies PhotoRecord);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  return id;
}

/** Lấy một ảnh theo id. */
export async function getPhoto(id: string): Promise<PhotoRecord | null> {
  const db = await open();
  const rec = await new Promise<PhotoRecord | null>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).get(id);
    req.onsuccess = () => resolve((req.result as PhotoRecord) ?? null);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return rec;
}

/** Toàn bộ ảnh, sắp theo thời gian. */
export async function listPhotos(): Promise<PhotoRecord[]> {
  const db = await open();
  const all = await new Promise<PhotoRecord[]>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => resolve(req.result as PhotoRecord[]);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return all.sort((a, b) => a.ts - b.ts);
}

/** Xoá một ảnh. */
export async function deletePhoto(id: string): Promise<void> {
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

/** Xoá sạch ảnh, dùng khi người dùng muốn dọn hết. */
export async function clearPhotos(): Promise<void> {
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}
