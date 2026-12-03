import type { CSSProperties } from 'react';
import type {
  FolderBackgroundDesign,
  FolderBlockStyles,
  FolderClassicCoverDesign,
  FolderDesign,
  FolderFontKey,
  FolderPageDesign,
  FolderTextStyle,
} from '../../types';

export type ResolvedTextStyle = { font: FolderFontKey; size: number; color: string };
export type ResolvedBackground = {
  enabled: boolean;
  color: string;
  imageEnabled: boolean;
  transparency: number;
  grayscale: boolean;
};
export type ResolvedClassicCover = {
  showHeader: boolean;
  showFooter: boolean;
  showLogo: boolean;
  logoX: number;
  logoY: number;
  logoWidth: number;
  titleX: number;
  titleY: number;
  titleWidth: number;
  subtitleX: number;
  subtitleY: number;
  subtitleWidth: number;
  background: ResolvedBackground;
  title: ResolvedTextStyle;
  subtitle: ResolvedTextStyle;
};
export type ResolvedBlockStyles = Record<
  'mensagem_pastoral' | 'avisos' | 'aniversariantes' | 'programacao' | 'agenda',
  ResolvedTextStyle
>;
export type ResolvedFolderDesign = {
  classicCover: ResolvedClassicCover;
  page: { background: ResolvedBackground };
  blockStyles: ResolvedBlockStyles;
};

export const FONT_STACKS: Record<string, { heading: string; body: string }> = {
  sans: {
    heading: "'Inter','Roboto','Segoe UI',Arial,sans-serif",
    body: "'Inter','Roboto','Segoe UI',Arial,sans-serif",
  },
  serif: {
    heading: "Georgia,'Times New Roman',serif",
    body: "Georgia,'Times New Roman',serif",
  },
  mono: {
    heading: "'Roboto Mono','Courier New',monospace",
    body: "'Roboto Mono','Courier New',monospace",
  },
  condensed: {
    heading: "'Arial Narrow','Roboto Condensed',Arial,sans-serif",
    body: "'Arial Narrow','Roboto Condensed',Arial,sans-serif",
  },
};

export const FONT_OPTIONS: { value: FolderFontKey; labelKey: string }[] = [
  { value: '', labelKey: 'fontDefault' },
  { value: 'sans', labelKey: 'fontSans' },
  { value: 'serif', labelKey: 'fontSerif' },
  { value: 'mono', labelKey: 'fontMono' },
  { value: 'condensed', labelKey: 'fontCondensed' },
];

export function resolveFonts(key?: string): { heading: string; body: string } {
  return (key && FONT_STACKS[key]) || FONT_STACKS.sans;
}

export const DEFAULT_COVER_BACKGROUND: FolderBackgroundDesign = {
  enabled: false,
  color: '#F8F9FA',
  imageEnabled: true,
  transparency: 0,
  grayscale: false,
};

export const DEFAULT_PAGE_BACKGROUND: FolderBackgroundDesign = {
  enabled: false,
  color: '',
  imageEnabled: true,
  transparency: 0,
  grayscale: false,
};

export const DEFAULT_CLASSIC_COVER: FolderClassicCoverDesign = {
  showHeader: true,
  showFooter: true,
  showLogo: false,
  logoX: 50,
  logoY: 16,
  logoWidth: 34,
  titleX: 50,
  titleY: 48,
  titleWidth: 80,
  subtitleX: 50,
  subtitleY: 56,
  subtitleWidth: 80,
  background: { ...DEFAULT_COVER_BACKGROUND },
  title: { font: '', size: 30, color: '' },
  subtitle: { font: '', size: 12.5, color: '' },
};

export const DEFAULT_BLOCK_STYLES: Required<FolderBlockStyles> = {
  mensagem_pastoral: { font: '', size: 13, color: '' },
  avisos: { font: '', size: 11.5, color: '' },
  aniversariantes: { font: '', size: 12, color: '' },
  programacao: { font: '', size: 13, color: '' },
  agenda: { font: '', size: 12.5, color: '' },
};

export const DEFAULT_FOLDER_DESIGN: FolderDesign = {
  classicCover: { ...DEFAULT_CLASSIC_COVER },
  page: { background: { ...DEFAULT_PAGE_BACKGROUND } },
  blockStyles: {
    mensagem_pastoral: { ...DEFAULT_BLOCK_STYLES.mensagem_pastoral },
    avisos: { ...DEFAULT_BLOCK_STYLES.avisos },
    aniversariantes: { ...DEFAULT_BLOCK_STYLES.aniversariantes },
    programacao: { ...DEFAULT_BLOCK_STYLES.programacao },
    agenda: { ...DEFAULT_BLOCK_STYLES.agenda },
  },
};

function clamp(value: unknown, fallback: number, min: number, max: number): number {
  const num = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.min(max, Math.max(min, num));
}

function normalizeTextStyle(
  raw: FolderTextStyle | undefined,
  fallback: FolderTextStyle,
  min: number,
  max: number,
): ResolvedTextStyle {
  return {
    font: raw?.font ?? fallback.font ?? '',
    size: clamp(raw?.size, fallback.size ?? min, min, max),
    color: raw?.color ?? fallback.color ?? '',
  };
}

function normalizeBackground(
  raw: FolderBackgroundDesign | undefined,
  fallback: FolderBackgroundDesign,
): ResolvedBackground {
  return {
    enabled: raw?.enabled ?? fallback.enabled ?? false,
    color: raw?.color ?? fallback.color ?? '',
    imageEnabled: raw?.imageEnabled ?? fallback.imageEnabled ?? true,
    transparency: clamp(
      raw?.transparency,
      typeof raw?.opacity === 'number'
        ? 100 - raw.opacity
        : fallback.transparency ?? 0,
      0,
      100,
    ),
    grayscale: raw?.grayscale ?? fallback.grayscale ?? false,
  };
}

export function normalizeDesign(raw?: FolderDesign | null): ResolvedFolderDesign {
  const cover = raw?.classicCover;
  const page = raw?.page;
  const styles = raw?.blockStyles;
  return {
    classicCover: {
      showHeader: cover?.showHeader ?? true,
      showFooter: cover?.showFooter ?? true,
      showLogo: cover?.showLogo ?? false,
      logoX: clamp(cover?.logoX, DEFAULT_CLASSIC_COVER.logoX ?? 50, 0, 100),
      logoY: clamp(cover?.logoY, DEFAULT_CLASSIC_COVER.logoY ?? 16, 0, 100),
      logoWidth: clamp(cover?.logoWidth, DEFAULT_CLASSIC_COVER.logoWidth ?? 34, 10, 100),
      titleX: clamp(cover?.titleX, DEFAULT_CLASSIC_COVER.titleX ?? 50, 0, 100),
      titleY: clamp(cover?.titleY, DEFAULT_CLASSIC_COVER.titleY ?? 48, 0, 100),
      titleWidth: clamp(
        cover?.titleWidth,
        DEFAULT_CLASSIC_COVER.titleWidth ?? 80,
        10,
        100,
      ),
      subtitleX: clamp(
        cover?.subtitleX,
        DEFAULT_CLASSIC_COVER.subtitleX ?? 50,
        0,
        100,
      ),
      subtitleY: clamp(
        cover?.subtitleY,
        DEFAULT_CLASSIC_COVER.subtitleY ?? 56,
        0,
        100,
      ),
      subtitleWidth: clamp(
        cover?.subtitleWidth,
        DEFAULT_CLASSIC_COVER.subtitleWidth ?? 80,
        10,
        100,
      ),
      background: normalizeBackground(
        cover?.background,
        DEFAULT_CLASSIC_COVER.background ?? DEFAULT_COVER_BACKGROUND,
      ),
      title: normalizeTextStyle(cover?.title, DEFAULT_CLASSIC_COVER.title ?? {}, 16, 48),
      subtitle: normalizeTextStyle(
        cover?.subtitle,
        DEFAULT_CLASSIC_COVER.subtitle ?? {},
        8,
        24,
      ),
    },
    page: {
      background: normalizeBackground(
        page?.background,
        DEFAULT_PAGE_BACKGROUND,
      ),
    },
    blockStyles: {
      mensagem_pastoral: normalizeTextStyle(
        styles?.mensagem_pastoral,
        DEFAULT_BLOCK_STYLES.mensagem_pastoral,
        8,
        24,
      ),
      avisos: normalizeTextStyle(
        styles?.avisos,
        DEFAULT_BLOCK_STYLES.avisos,
        8,
        24,
      ),
      aniversariantes: normalizeTextStyle(
        styles?.aniversariantes,
        DEFAULT_BLOCK_STYLES.aniversariantes,
        8,
        24,
      ),
      programacao: normalizeTextStyle(
        styles?.programacao,
        DEFAULT_BLOCK_STYLES.programacao,
        8,
        24,
      ),
      agenda: normalizeTextStyle(
        styles?.agenda,
        DEFAULT_BLOCK_STYLES.agenda,
        8,
        24,
      ),
    },
  };
}

export function resolveTextStyle(
  style: { font?: string; size?: number; color?: string } | undefined,
  fallback: { font?: string; size?: number; color?: string },
  role: 'heading' | 'body' = 'body',
): CSSProperties {
  const fontKey = style?.font || fallback.font || '';
  const stack = resolveFonts(fontKey);
  return {
    fontFamily: role === 'heading' ? stack.heading : stack.body,
    fontSize: clamp(style?.size, fallback.size ?? 12, 6, 64),
    color: style?.color || fallback.color || undefined,
  };
}

export function hasMeaningfulHtml(value: string | null | undefined): boolean {
  return htmlToPlainText(value).length > 0;
}

export function htmlToPlainText(value: string | null | undefined): string {
  return (value || '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6]|blockquote)>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

export function splitPlainTextNodes(value: string): string[] {
  const text = (value || '').trim();
  if (!text) return [];
  return text
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map(
      (part) =>
        `<p>${part
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/\n/g, '<br/>')}</p>`,
    );
}
