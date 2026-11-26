/**
 * Small client for the content-admin API.
 *
 * The browser never sees Supabase credentials: every call goes through the
 * Express/Vercel API, which authenticates with the existing admin token and
 * writes with the server-only service-role key.
 */

export type AdminLang = 'fr' | 'en' | 'de' | 'es' | 'pl' | 'nl';

export const ADMIN_LANGS: AdminLang[] = ['fr', 'en', 'de', 'es', 'pl', 'nl'];

export const LANG_LABELS: Record<AdminLang, string> = {
  fr: 'French',
  en: 'English',
  de: 'German',
  es: 'Spanish',
  pl: 'Polish',
  nl: 'Dutch',
};

const PUBLIC_SITE_ORIGIN = 'https://www.carzio.ma';

/**
 * Absolute public URL for a news/blog article.
 *
 * Admin links must not be relative: on admin.carzio.ma a relative link stays on
 * the admin host, whose catch-all route sends unknown paths to /dashboard.
 */
export function publicArticleUrl(
  kind: 'blog' | 'news',
  lang: AdminLang,
  slug: string,
): string {
  const path = `/${lang}/${kind}/${encodeURIComponent(slug)}`;
  if (typeof window === 'undefined') return `${PUBLIC_SITE_ORIGIN}${path}`;

  if (!import.meta.env.DEV) return `${PUBLIC_SITE_ORIGIN}${path}`;

  const { hostname, protocol, port, origin } = window.location;
  if (hostname.startsWith('admin.')) {
    const publicHost = hostname.replace(/^admin\./, '') || 'localhost';
    const publicPort = port ? `:${port}` : '';
    return `${protocol}//${publicHost}${publicPort}${path}`;
  }
  return `${origin}${path}`;
}

export interface DeployResult {
  ok: boolean;
  configured: boolean;
  status?: number;
  error?: string;
}

export class AdminApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'AdminApiError';
    this.status = status;
  }
}

export async function adminFetch<T = unknown>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  const token = localStorage.getItem('admin_token');
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(path, { ...options, headers });
  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text.slice(0, 300) };
    }
  }

  if (!response.ok) {
    const message =
      (data as { error?: string } | null)?.error ||
      `Request failed (HTTP ${response.status})`;
    throw new AdminApiError(message, response.status);
  }

  return data as T;
}

/** Mirror of the server-side slug normaliser. */
export function slugify(value: string): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export function publishingMessage(
  result: DeployResult | undefined,
  savedLabel: string,
): string {
  if (!result) {
    return `${savedLabel} saved.`;
  }
  if (!result.configured) {
    return `${savedLabel} saved. Automatic rebuild is not configured, so the public site will update on the next deploy.`;
  }
  if (!result.ok) {
    return `${savedLabel} saved, but the rebuild could not be started: ${
      result.error || `HTTP ${result.status || 'error'}`
    }. Start a deploy manually.`;
  }
  return `${savedLabel} saved. The public site will refresh in about 1–2 minutes.`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the image file.'));
    reader.readAsDataURL(blob);
  });
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('This file is not a readable image.'));
    };
    image.src = objectUrl;
  });
}

export interface CompressedImage {
  dataBase64: string;
  contentType: string;
  filename: string;
}

/**
 * Resize to at most 1600 px and encode as WebP before upload. Vercel limits a
 * request body to 4.5 MB, and phone photos are routinely 4–12 MB.
 */
export async function compressImage(
  file: File,
  maxDimension = 1600,
  quality = 0.82,
): Promise<CompressedImage> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Choose an image file (JPG, PNG or WebP).');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('This image is larger than 15 MB. Choose a smaller file.');
  }

  const image = await loadImage(file);
  const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Your browser cannot process this image.');
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, width, height);

  const toBlob = (q: number) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', q));

  // A base64 payload is about 33% larger than the file. Keeping the encoded
  // image at or below 2.75 MB leaves room for JSON overhead under Vercel's
  // 4.5 MB request-body limit. Retry at lower quality before giving up.
  const maxUploadBytes = 2.75 * 1024 * 1024;
  let blob: Blob | null = null;
  for (const attempt of [quality, 0.72, 0.62, 0.5]) {
    blob = await toBlob(attempt);
    if (blob && blob.size <= maxUploadBytes) break;
  }
  if (!blob) throw new Error('Could not encode this image.');
  if (blob.size > maxUploadBytes) {
    throw new Error(
      'This photo is still too large after compression. Choose a smaller image or reduce its dimensions.',
    );
  }

  const filename = `${slugify(file.name.replace(/\.[^.]+$/, '')) || 'image'}.webp`;
  return {
    dataBase64: await readAsDataUrl(blob),
    contentType: 'image/webp',
    filename,
  };
}

export interface UploadResult {
  ok: boolean;
  url: string;
  path: string;
}

/** Compress and upload one image, returning its public Supabase URL. */
export async function uploadImage(
  file: File,
  folder: 'cars' | 'news' | 'blog' | 'misc',
): Promise<UploadResult> {
  const compressed = await compressImage(file);
  return adminFetch<UploadResult>('/api/admin/upload', {
    method: 'POST',
    body: JSON.stringify({ ...compressed, folder }),
  });
}
