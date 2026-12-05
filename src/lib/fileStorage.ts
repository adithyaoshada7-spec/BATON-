import JSZip from 'jszip';
import { StoredFileRef } from '../types/baton';
import { isSupabaseConfigured, supabase } from './supabase';

const IDB_NAME = 'baton_files_db';
const IDB_STORE = 'files';

function openFilesDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveBlobToIdb(key: string, dataUrl: string): Promise<void> {
  const db = await openFilesDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put({ key, dataUrl });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function getBlobFromIdb(key: string): Promise<string | null> {
  const db = await openFilesDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readonly');
    const req = tx.objectStore(IDB_STORE).get(key);
    req.onsuccess = () => resolve(req.result?.dataUrl ?? null);
    req.onerror = () => reject(req.error);
  });
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export async function uploadDeliverableFile(
  file: File,
  folderPrefix: string,
  uploadedByName: string,
  bucket: 'content-deliverables' | 'brand-assets' = 'content-deliverables'
): Promise<StoredFileRef> {
  const id = crypto.randomUUID();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path = `${folderPrefix}/${Date.now()}-${safeName}`;

  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.storage.from(bucket).upload(path, file, {
      upsert: true,
      contentType: file.type || 'application/octet-stream',
    });
    if (error) {
      throw new Error(`Cloud upload failed (${bucket}): ${error.message}`);
    }
    return {
      id,
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      fileSize: file.size,
      storageType: 'supabase',
      storageKey: `${bucket}:${path}`,
      uploadedAt: new Date().toISOString(),
      uploadedByName,
    };
  }

  const dataUrl = await fileToDataUrl(file);
  const idbKey = `${folderPrefix}-${id}`;
  await saveBlobToIdb(idbKey, dataUrl);

  return {
    id,
    fileName: file.name,
    mimeType: file.type || 'application/octet-stream',
    fileSize: file.size,
    storageType: 'indexeddb',
    storageKey: idbKey,
    uploadedAt: new Date().toISOString(),
    uploadedByName,
  };
}

export async function resolveFilePreviewUrl(fileRef: StoredFileRef): Promise<string | null> {
  if (fileRef.storageType === 'inline_svg') {
    return fileRef.storageKey;
  }
  if (fileRef.storageType === 'supabase' && supabase) {
    const [bucket, ...rest] = fileRef.storageKey.split(':');
    const path = rest.join(':');
    const { data } = supabase.storage.from(bucket).getPublicUrl(path);
    return data.publicUrl;
  }
  if (fileRef.storageType === 'indexeddb') {
    return getBlobFromIdb(fileRef.storageKey);
  }
  return null;
}

async function fetchAsBlob(fileRef: StoredFileRef): Promise<Blob> {
  const url = await resolveFilePreviewUrl(fileRef);
  if (!url) {
    return new Blob([`BATON file placeholder for ${fileRef.fileName}`], { type: 'text/plain' });
  }
  const res = await fetch(url);
  return res.blob();
}

export async function downloadSingleFile(fileRef: StoredFileRef): Promise<void> {
  const blob = await fetchAsBlob(fileRef);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileRef.fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function downloadFilesAsPack(
  files: StoredFileRef[],
  packName: string
): Promise<void> {
  if (files.length === 0) return;
  if (files.length === 1) {
    await downloadSingleFile(files[0]);
    return;
  }
  const zip = new JSZip();
  for (const f of files) {
    const blob = await fetchAsBlob(f);
    zip.file(f.fileName, blob);
  }
  const archive = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(archive);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${packName.replace(/[^a-zA-Z0-9_-]/g, '_')}.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Generates crisp inline SVG preview artwork data URIs for seeded deliverables
 * so realistic artwork cards display immediately offline & online.
 */
export function makeSvgArtworkDataUri(opts: {
  brand: string;
  headline: string;
  subline: string;
  priceTag?: string;
  bgColor: string;
  accentColor: string;
  cardColor?: string;
}): string {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const cardBg = opts.cardColor || '#F6EEDF';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="540" viewBox="0 0 800 540">
  <rect width="800" height="540" fill="${opts.bgColor}"/>
  <rect x="70" y="34" width="660" height="472" rx="18" fill="${cardBg}"/>
  <rect x="70" y="34" width="660" height="62" rx="18" fill="${opts.accentColor}"/>
  <rect x="70" y="76" width="660" height="20" fill="${opts.accentColor}"/>
  <text x="400" y="73" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="22" font-weight="800" letter-spacing="2" fill="#FFFFFF">${esc(opts.brand.toUpperCase())}</text>
  <text x="400" y="156" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="40" font-weight="800" fill="#1F2937">${esc(opts.headline)}</text>
  <text x="400" y="198" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="22" font-weight="600" fill="#4B5563">${esc(opts.subline)}</text>
  <circle cx="400" cy="316" r="88" fill="#E9D8A6" stroke="#D97706" stroke-width="5"/>
  <circle cx="372" cy="292" r="24" fill="#B45309"/>
  <circle cx="426" cy="292" r="22" fill="#15803D"/>
  <circle cx="358" cy="338" r="20" fill="#DC2626"/>
  <circle cx="406" cy="342" r="24" fill="#92400E"/>
  <circle cx="446" cy="328" r="18" fill="#CA8A04"/>
  ${
    opts.priceTag
      ? `<rect x="215" y="426" width="370" height="50" rx="25" fill="${opts.accentColor}"/>
  <text x="400" y="458" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="22" font-weight="800" fill="#FFFFFF">${esc(opts.priceTag)}</text>`
      : ''
  }
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
