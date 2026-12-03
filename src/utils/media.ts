import type { MediaAsset, MediaKind } from '../types';

const IMAGE_EXTENSIONS = new Set([
  'jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'svg', 'avif',
]);

export function mediaKindFromName(name: string): MediaKind {
  const extension = name.split('?')[0].split('.').pop()?.toLowerCase() ?? '';
  return IMAGE_EXTENSIONS.has(extension) ? 'IMAGE' : 'FILE';
}

export function mediaExtension(name: string): string {
  const clean = name.split('?')[0].split('#')[0];
  return (clean.split('.').pop() ?? '').toLowerCase();
}

export function formatBytes(size: number | null | undefined): string {
  if (!size || size <= 0) return '';
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = size;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  const digits = value >= 10 || index === 0 ? 0 : 1;
  return `${value.toFixed(digits)} ${units[index]}`;
}

export function isImage(item: MediaAsset): boolean {
  return item.kind === 'IMAGE' || (item.mime_type || '').startsWith('image/');
}

export function downloadUrl(url: string, name?: string): string {
  if (!url || url.startsWith('/')) return url;
  if (!url.includes('res.cloudinary.com') || !url.includes('/upload/')) {
    return url;
  }
  const [prefix, suffix] = url.split('/upload/');
  const downloadName = name?.replace(/[^\w.-]+/g, '_') || 'midia';
  const flag = `fl_attachment:${encodeURIComponent(downloadName)}`;
  return `${prefix}/upload/${flag}/${suffix}`;
}
