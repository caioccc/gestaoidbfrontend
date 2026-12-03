import fs from 'fs';
import path from 'path';
import type { MediaKind } from '../types';

const MEDIA_EXTENSIONS = /\.(png|jpe?g|webp|gif|bmp|svg|avif|pdf)$/i;
const IMAGE_EXTENSIONS = /\.(png|jpe?g|webp|gif|bmp|svg|avif)$/i;

export interface PublicMediaEntry {
  name: string;
  url: string;
  kind: MediaKind;
  size: number | null;
  created_at: string | null;
}

export function listPublicMediaEntries(): PublicMediaEntry[] {
  const directory = path.join(process.cwd(), 'public', 'logos');
  let names: string[] = [];
  try {
    names = fs.readdirSync(directory);
  } catch {
    names = [];
  }

  return names
    .filter((name) => MEDIA_EXTENSIONS.test(name))
    .map((name) => {
      const filePath = path.join(directory, name);
      let size: number | null = null;
      let createdAt: string | null = null;
      try {
        const stat = fs.statSync(filePath);
        size = stat.size;
        createdAt = stat.mtime.toISOString();
      } catch {
        // Arquivo removido entre a listagem e o stat: mantém os metadados vazios.
      }
      return {
        name,
        url: `/logos/${encodeURIComponent(name)}`,
        kind: IMAGE_EXTENSIONS.test(name) ? 'IMAGE' : 'FILE',
        size,
        created_at: createdAt,
      } as PublicMediaEntry;
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}
