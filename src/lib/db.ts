import type { DownloadMeta } from "@/types";

const DB_NAME = "mimusica";
const META = "meta";
const BLOBS = "blobs";

export interface StoredMeta extends DownloadMeta {
  id: string;
  art?: Blob;
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(META)) db.createObjectStore(META, { keyPath: "id" });
      if (!db.objectStoreNames.contains(BLOBS)) db.createObjectStore(BLOBS, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function wrap<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveDownload(meta: StoredMeta, blob: Blob) {
  const db = await open();
  const tx = db.transaction([META, BLOBS], "readwrite");
  tx.objectStore(META).put(meta);
  tx.objectStore(BLOBS).put({ id: meta.id, blob });
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function listDownloads(): Promise<StoredMeta[]> {
  const db = await open();
  const all = await wrap(db.transaction(META).objectStore(META).getAll());
  return (all as StoredMeta[]).sort((a, b) => b.savedAt - a.savedAt);
}

export async function getBlob(id: string): Promise<Blob | null> {
  const db = await open();
  const row = await wrap(db.transaction(BLOBS).objectStore(BLOBS).get(id));
  return row?.blob ?? null;
}

export async function putBlob(id: string, blob: Blob) {
  const db = await open();
  const tx = db.transaction(BLOBS, "readwrite");
  tx.objectStore(BLOBS).put({ id, blob });
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function deleteBlob(id: string) {
  const db = await open();
  const tx = db.transaction(BLOBS, "readwrite");
  tx.objectStore(BLOBS).delete(id);
  await new Promise<void>((resolve) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export async function deleteDownload(id: string) {
  const db = await open();
  const tx = db.transaction([META, BLOBS], "readwrite");
  tx.objectStore(META).delete(id);
  tx.objectStore(BLOBS).delete(id);
  tx.objectStore(BLOBS).delete("anim:" + id);
  await new Promise<void>((resolve) => {
    tx.oncomplete = () => resolve();
  });
}
