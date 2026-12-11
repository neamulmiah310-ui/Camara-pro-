import type { RecordedVideoItem } from '../types/camera';

const DB_NAME = 'procam_gallery_db';
const STORE_NAME = 'videos';
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB is unavailable'));
  }
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveVideoToGallery(item: RecordedVideoItem): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAllGalleryVideos(): Promise<RecordedVideoItem[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const request = tx.objectStore(STORE_NAME).getAll();
    request.onsuccess = () => {
      const items = (request.result as RecordedVideoItem[]) || [];
      items.sort((a, b) => b.createdAt - a.createdAt);
      resolve(items);
    };
    request.onerror = () => reject(request.error);
  });
}

export async function deleteGalleryVideo(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function extractVideoMetadataAndThumbnail(blob: Blob): Promise<{
  width: number;
  height: number;
  durationSec: number;
  thumbnailDataUrl?: string;
}> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.src = url;

    let settled = false;
    let seekTimer: number | null = null;

    const cleanup = () => {
      if (seekTimer !== null) {
        window.clearTimeout(seekTimer);
        seekTimer = null;
      }
      URL.revokeObjectURL(url);
      video.remove();
    };

    const finish = (result: {
      width: number;
      height: number;
      durationSec: number;
      thumbnailDataUrl?: string;
    }) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      cleanup();
      resolve(result);
    };

    const timeout = window.setTimeout(() => {
      finish({ width: 0, height: 0, durationSec: 0 });
    }, 3500);

    video.onloadeddata = () => {
      const width = video.videoWidth || 0;
      const height = video.videoHeight || 0;
      const durationSec = Number.isFinite(video.duration) ? video.duration : 0;

      const captureThumb = () => {
        let thumbnailDataUrl: string | undefined;
        try {
          if (width > 0 && height > 0) {
            const canvas = document.createElement('canvas');
            const targetW = 240;
            const targetH = Math.round((height / width) * targetW) || 426;
            canvas.width = targetW;
            canvas.height = targetH;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(video, 0, 0, targetW, targetH);
              thumbnailDataUrl = canvas.toDataURL('image/jpeg', 0.72);
            }
          }
        } catch {
          // Ignore thumbnail errors
        }
        finish({ width, height, durationSec, thumbnailDataUrl });
      };

      video.onseeked = captureThumb;
      seekTimer = window.setTimeout(captureThumb, 300);

      try {
        video.currentTime = Math.min(0.2, durationSec || 0);
      } catch {
        captureThumb();
      }
    };

    video.onerror = () => {
      finish({ width: 0, height: 0, durationSec: 0 });
    };
  });
}

export function triggerDeviceDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function shareOrSaveToDeviceGallery(item: RecordedVideoItem): Promise<'shared' | 'downloaded'> {
  const file = new File([item.blob], item.filename, { type: item.mimeType || 'video/mp4' });
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        files: [file],
        title: item.filename,
      });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'shared';
      }
    }
  }
  triggerDeviceDownload(item.blob, item.filename);
  return 'downloaded';
}

export function formatFilename(ext: 'mp4' | 'webm'): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `VID_${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(
    d.getHours()
  )}${pad(d.getMinutes())}${pad(d.getSeconds())}.${ext}`;
}

export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
