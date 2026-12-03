import React, {
  createContext,
  forwardRef,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { sanitizeHtml, hasHtmlTags } from '../../utils/sanitize';
import { buildPixPayload } from '../../utils/pix';
import type {
  FolderBackgroundDesign,
  FolderBlockKey,
  FolderCultoAniversarianteItem,
  FolderCultoAnuncioItem,
  FolderCultoProgramacaoItem,
  FolderCultoRow,
  FolderCultoQr,
  FolderCultoServiceType,
  FolderCultoTipo,
  FolderBlocks,
  FolderDesign,
  FolderTextStyle,
  TrifoldChurch,
  TrifoldLink,
} from '../../types';
import type { TranslationDict } from '../../i18n';
import {
  DEFAULT_BLOCK_STYLES,
  DEFAULT_CLASSIC_COVER,
  normalizeDesign,
  resolveFonts,
  resolveTextStyle,
  splitPlainTextNodes,
  type ResolvedFolderDesign,
} from './folderDesign';
import {
  ARTICLE_KEY,
  computeFolderLayout,
  emptyAssignment,
  type BlockMeasurement,
  type FlowAssignment,
  type FlowFragment,
} from './folderLayout';

export type { TrifoldChurch } from '../../types';

// Dimensões físicas: A4 paisagem (297 x 210 mm) @ 96 dpi.
const SHEET_W = 1123;
const SHEET_H = 794;
const COLUMN_PAD = '6mm 8mm';
const MM = 96 / 25.4;

// Largura/altura úteis de uma coluna (110.99mm de largura, 198mm de altura).
const COLUMN_CONTENT_W = SHEET_W / 3 - 2 * 8 * MM;
const COLUMN_CONTENT_H = SHEET_H - 2 * 6 * MM;
const SECTION_GAP = 18;

const TRIFOLD_PROSE = `
.tfolder-prose{font-size:13px;line-height:1.65;font-family:var(--tf-body-font,Georgia,serif);color:var(--tf-ink,#1f2937);text-align:justify;overflow-wrap:anywhere;}
.tfolder-prose p{margin:0 0 8px 0;}
.tfolder-prose h1,.tfolder-prose h2,.tfolder-prose h3{font-family:var(--tf-heading-font,Georgia,serif);color:var(--tf-accent,#14284b);margin:12px 0 6px 0;line-height:1.3;}
.tfolder-prose h1{font-size:18px;} .tfolder-prose h2{font-size:16px;} .tfolder-prose h3{font-size:14px;}
.tfolder-prose ul,.tfolder-prose ol{margin:0 0 8px 0;padding-left:20px;}
.tfolder-prose li{margin-bottom:2px;}
.tfolder-prose blockquote{margin:0 0 8px 0;padding:1px 0 1px 10px;border-left:3px solid var(--tf-accent,#c9a227);color:var(--tf-muted,#4b5563);font-style:italic;}
.tfolder-prose a{color:var(--tf-accent,#1e3a5f);text-decoration:underline;}
.tfolder-prose hr{border:none;border-top:1px solid var(--tf-line,#d1d5db);margin:12px 0;}
.tfolder-prose mark{background:#fde68a;padding:0 2px;}
`;

const TRIFOLD_THEME_CSS = `
.qrcode-container{display:flex;align-items:center;justify-content:center;width:100%;}
.qrcode-container svg,
.qrcode-container img,
.qrcode-container canvas{max-width:90px !important;width:90px !important;height:auto !important;object-fit:contain;margin:0 auto;display:block;}
.qrcode-mini{display:flex;align-items:center;justify-content:center;}
.qrcode-mini svg,
.qrcode-mini img,
.qrcode-mini canvas{max-width:72px !important;width:72px !important;height:auto !important;object-fit:contain;margin:0 auto;display:block;}
@media print{
  @page{size:A4 landscape;margin:0;}
  .trifold-scale{transform:none !important;}
  .trifold-spacer{display:none !important;}
  .folha-externa,.folha-interna{
    width:297mm !important;
    height:210mm !important;
    box-shadow:none !important;
    page-break-after:always;
    page-break-inside:avoid;
  }
  .folha-continuacao{
    width:297mm !important;
    height:210mm !important;
    box-shadow:none !important;
    page-break-after:always;
    page-break-inside:avoid;
  }
}
`;

const sanitizeCache = new Map<string, Promise<string>>();

function useSanitizedHtml(html: string): { clean: string; resolved: boolean } {
  const [state, setState] = useState<{ clean: string; resolved: boolean }>({
    clean: '',
    resolved: false,
  });
  useEffect(() => {
    let active = true;
    const key = html || '';
    let job = sanitizeCache.get(key);
    if (!job) {
      job = sanitizeHtml(key || '<p></p>');
      sanitizeCache.set(key, job);
    }
    job.then((value) => {
      if (active) setState({ clean: value, resolved: true });
    });
    return () => {
      active = false;
    };
  }, [html]);
  return state;
}

const EMPTY_STRINGS: string[] = [];

function useSanitizedValues(values: string[]): { clean: string[]; resolved: boolean } {
  const key = `${values.length}\u0000${values.join('\u0001')}`;
  const valuesRef = useRef(values);
  valuesRef.current = values;
  const [state, setState] = useState<{ clean: string[]; resolved: boolean; key: string }>({
    clean: [],
    resolved: false,
    key: '',
  });
  useEffect(() => {
    let active = true;
    const current = valuesRef.current;
    if (current.length === 0) {
      setState({ clean: [], resolved: true, key });
      return () => {
        active = false;
      };
    }
    Promise.all(
      current.map((value) => {
        const raw = value || '';
        let job = sanitizeCache.get(raw);
        if (!job) {
          job = sanitizeHtml(raw || '<p></p>');
          sanitizeCache.set(raw, job);
        }
        return job;
      }),
    ).then((clean) => {
      if (active) setState({ clean, resolved: true, key });
    });
    return () => {
      active = false;
    };
  }, [key]);
  if (state.key !== key) {
    return { clean: EMPTY_STRINGS, resolved: false };
  }
  return { clean: state.clean, resolved: state.resolved };
}

function parseHtmlNodes(html: string): string[] {
  const clean = (html || '').trim();
  if (!clean) return [];
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') return [clean];
  const source = hasHtmlTags(clean) ? clean : splitPlainTextNodes(clean).join('');
  const doc = new DOMParser().parseFromString(source, 'text/html');
  const nodes: string[] = [];
  Array.from(doc.body.childNodes).forEach((node) => {
    if (node.nodeType === 3) {
      const text = (node.textContent || '').trim();
      if (text) {
        const paragraph = doc.createElement('p');
        paragraph.textContent = text;
        nodes.push(...splitOversizedElement(paragraph));
      }
      return;
    }
    if (node.nodeType !== 1) return;
    const el = node as Element;
    if (el.tagName === 'UL' || el.tagName === 'OL') {
      const tag = el.tagName.toLowerCase();
      Array.from(el.children).forEach((child) => {
        if (child.tagName === 'LI') {
          const list = doc.createElement(tag);
          list.appendChild(child.cloneNode(true));
          nodes.push(...splitOversizedElement(list));
        }
      });
      return;
    }
    nodes.push(...splitOversizedElement(el));
  });
  return nodes;
}

function splitOversizedElement(element: Element, maxCharacters = 320): string[] {
  const text = element.textContent || '';
  if (text.length <= maxCharacters) return [element.outerHTML];

  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  while (walker.nextNode()) textNodes.push(walker.currentNode as Text);
  if (textNodes.length === 0) return [element.outerHTML];

  const pointAt = (offset: number): [Text, number] => {
    let consumed = 0;
    for (const node of textNodes) {
      const next = consumed + node.length;
      if (offset <= next) return [node, offset - consumed];
      consumed = next;
    }
    const last = textNodes[textNodes.length - 1];
    return [last, last.length];
  };

  const segments: string[] = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + maxCharacters, text.length);
    if (end < text.length) {
      const whitespace = text.lastIndexOf(' ', end);
      if (whitespace > start + maxCharacters * 0.6) end = whitespace + 1;
    }
    const [startNode, startOffset] = pointAt(start);
    const [endNode, endOffset] = pointAt(end);
    const range = document.createRange();
    range.setStart(startNode, startOffset);
    range.setEnd(endNode, endOffset);
    const fragment = element.cloneNode(false) as Element;
    fragment.appendChild(range.cloneContents());
    segments.push(fragment.outerHTML);
    start = end;
  }
  return segments;
}

export interface TrifoldFolderData {
  tipo: FolderCultoTipo;
  title: string;
  subtitle: string;
  versiculo?: string;
  cover_template?: number;
  theme_color: string;
  background_color?: string;
  cover_font?: string;
  cover_show_time?: boolean;
  cover_time?: string;
  design?: FolderDesign;
  cover_logo?: string | null;
  cover_bg_image?: string | null;
  page_bg_image?: string | null;
  mensagem_pastoral: string;
  article_title?: string;
  reference_start: string;
  reference_end: string;
  programacao: FolderCultoProgramacaoItem[];
  anuncios: FolderCultoAnuncioItem[];
  aniversariantes: FolderCultoAniversarianteItem[];
  qr: FolderCultoQr;
  service_type?: FolderCultoServiceType | '';
  social?: Record<string, boolean>;
  blocks?: Partial<FolderBlocks>;
  block_order?: FolderBlockKey[];
  rows: FolderCultoRow[];
}

interface FolderTrifoldProps {
  folder: TrifoldFolderData;
  church?: TrifoldChurch;
  t: TranslationDict;
  locale: 'pt-br' | 'en' | 'es';
  interactive?: boolean;
  exportMode?: boolean;
  previewScale?: number;
  previewSide?: 'all' | 'a' | 'b';
  onOverflowChange?: (overflow: boolean) => void;
}

// ---- Sistema de temas (Clássico / Moderno / Elegante) ---------------------
interface TrifoldCoverTheme {
  band: boolean;
  background: string;
  ink: string;
  subInk: string;
  nameInk: string;
  tagBg: string;
  tagInk: string;
  tagBorder: string;
  titleBox: boolean;
  titleBoxBg: string;
  titleBoxInk: string;
  cardBg: string;
  cardBorder: string;
  cardInk: string;
  divider: string;
  frame: string;
}

interface TrifoldTheme {
  key: 'classic' | 'modern' | 'elegant' | 'minimal' | 'custom';
  pageBg: string;
  ink: string;
  muted: string;
  line: string;
  surface: string;
  accent: string;
  headingFont: string;
  bodyFont: string;
  cover: TrifoldCoverTheme;
}

function buildCustomTheme(
  themeColor: string,
  backgroundColor?: string,
  coverFont?: string
): TrifoldTheme {
  const accent = themeColor || '#1d4ed8';
  const fonts = resolveFonts(coverFont);
  return {
    key: 'custom',
    pageBg: backgroundColor || '#ffffff',
    ink: '#1f2937',
    muted: '#6b7280',
    line: `${accent}33`,
    surface: '#ffffff',
    accent,
    headingFont: fonts.heading,
    bodyFont: fonts.body,
    cover: {
      band: false,
      background: `linear-gradient(160deg, ${accent}, ${shade(accent, -28)})`,
      ink: '#ffffff',
      subInk: 'rgba(255,255,255,0.85)',
      nameInk: '#ffffff',
      tagBg: 'rgba(255,255,255,0.18)',
      tagInk: '#ffffff',
      tagBorder: 'rgba(255,255,255,0.45)',
      titleBox: true,
      titleBoxBg: '#ffffff',
      titleBoxInk: accent,
      cardBg: 'rgba(255,255,255,0.9)',
      cardBorder: 'rgba(255,255,255,0.5)',
      cardInk: '#1f2937',
      divider: 'rgba(255,255,255,0.5)',
      frame: 'none',
    },
  };
}

function getTrifoldTheme(
  template: number,
  themeColor: string,
  backgroundColor?: string,
  coverFont?: string
): TrifoldTheme {
  if (template === 5) {
    return buildCustomTheme(themeColor, backgroundColor, coverFont);
  }
  if (template === 4) {
    return {
      key: 'minimal',
      pageBg: '#ffffff',
      ink: '#111111',
      muted: '#555555',
      line: '#111111',
      surface: '#ffffff',
      accent: '#111111',
      headingFont: "'Inter','Roboto','Segoe UI',Arial,sans-serif",
      bodyFont: "'Inter','Roboto','Segoe UI',Arial,sans-serif",
      cover: {
        band: false,
        background: '#ffffff',
        ink: '#111111',
        subInk: '#333333',
        nameInk: '#111111',
        tagBg: '#ffffff',
        tagInk: '#111111',
        tagBorder: '#111111',
        titleBox: false,
        titleBoxBg: 'transparent',
        titleBoxInk: '#111111',
        cardBg: '#ffffff',
        cardBorder: '#111111',
        cardInk: '#111111',
        divider: '#111111',
        frame: '2px solid #111111',
      },
    };
  }
  if (template === 2) {
    return {
      key: 'modern',
      pageBg: '#ffffff',
      ink: '#111827',
      muted: '#6b7280',
      line: '#e5e7eb',
      surface: '#ffffff',
      accent: themeColor,
      headingFont: "'Inter','Roboto','Segoe UI',Arial,sans-serif",
      bodyFont: "'Inter','Roboto','Segoe UI',Arial,sans-serif",
      cover: {
        band: false,
        background: `linear-gradient(160deg, ${tint(themeColor, 0.88)}, ${tint(themeColor, 0.7)})`,
        ink: '#1f2937',
        subInk: '#4b5563',
        nameInk: shade(themeColor, -34),
        tagBg: themeColor,
        tagInk: '#ffffff',
        tagBorder: 'transparent',
        titleBox: true,
        titleBoxBg: themeColor,
        titleBoxInk: '#ffffff',
        cardBg: 'rgba(255,255,255,0.9)',
        cardBorder: `${themeColor}33`,
        cardInk: '#1f2937',
        divider: `${themeColor}33`,
        frame: 'none',
      },
    };
  }
  if (template === 3) {
    const gold = '#c9a227';
    const burgundy = '#7b2d3b';
    return {
      key: 'elegant',
      pageBg: '#fbfbfa',
      ink: '#2D3748',
      muted: '#718096',
      line: '#e2e8f0',
      surface: '#ffffff',
      accent: burgundy,
      headingFont: "Georgia,'Times New Roman',serif",
      bodyFont: "'Segoe UI',Arial,sans-serif",
      cover: {
        band: false,
        background: 'linear-gradient(168deg, #2D3748, #1a202c)',
        ink: '#f5f5f4',
        subInk: '#cbd5e0',
        nameInk: gold,
        tagBg: 'transparent',
        tagInk: gold,
        tagBorder: `${gold}99`,
        titleBox: false,
        titleBoxBg: 'transparent',
        titleBoxInk: '#f5f5f4',
        cardBg: 'rgba(255,255,255,0.05)',
        cardBorder: `${gold}55`,
        cardInk: '#f5f5f4',
        divider: `${gold}66`,
        frame: `1px solid ${gold}55`,
      },
    };
  }
  const navy = '#1A365D';
  const gold = '#b8953f';
  return {
    key: 'classic',
    pageBg: '#F8F9FA',
    ink: '#1f2937',
    muted: '#6b7280',
    line: '#d1d5db',
    surface: '#ffffff',
    accent: navy,
    headingFont: "Georgia,'Times New Roman',serif",
    bodyFont: "'Segoe UI',Arial,sans-serif",
    cover: {
      band: true,
      background: '#F8F9FA',
      ink: navy,
      subInk: '#4b5563',
      nameInk: '#ffffff',
      tagBg: navy,
      tagInk: '#ffffff',
      tagBorder: 'transparent',
      titleBox: false,
      titleBoxBg: 'transparent',
      titleBoxInk: navy,
      cardBg: '#ffffff',
      cardBorder: `${navy}22`,
      cardInk: '#1f2937',
      divider: gold,
      frame: 'none',
    },
  };
}

const TrifoldThemeContext = createContext<TrifoldTheme>(
  getTrifoldTheme(1, '#1A365D')
);

function useTrifoldTheme(): TrifoldTheme {
  return useContext(TrifoldThemeContext);
}

function intl(locale: 'pt-br' | 'en' | 'es') {
  return locale === 'pt-br' ? 'pt-BR' : locale === 'es' ? 'es-ES' : 'en-US';
}

function weekdayName(iso: string, locale: 'pt-br' | 'en' | 'es'): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  if (!y) return '';
  return new Intl.DateTimeFormat(intl(locale), { weekday: 'long' }).format(
    new Date(y, m - 1, d)
  );
}

function shortDate(iso: string, locale: 'pt-br' | 'en' | 'es'): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  if (!y) return iso;
  return new Intl.DateTimeFormat(intl(locale), {
    day: '2-digit',
    month: 'short',
  }).format(new Date(y, m - 1, d));
}

function fmtTime(value: string | null | undefined): string {
  if (!value) return '';
  return value.slice(0, 5);
}

function fmtAnniversary(item: FolderCultoAniversarianteItem, t: TranslationDict): string {
  const date = `${String(item.day).padStart(2, '0')}/${String(item.month).padStart(2, '0')}`;
  const age = item.age ? ` (${t.folders.ageYears.replace('{age}', String(item.age))})` : '';
  return `${item.name} - ${date}${age}`;
}

function groupRowsByDate(rows: FolderCultoRow[]): Record<string, FolderCultoRow[]> {
  const grouped: Record<string, FolderCultoRow[]> = {};
  [...rows]
    .sort((a, b) => a.date.localeCompare(b.date) || (a.start_time || '').localeCompare(b.start_time || '') || 0)
    .forEach((row) => {
      grouped[row.date] = grouped[row.date] || [];
      grouped[row.date].push(row);
    });
  return grouped;
}

function periodLabel(folder: TrifoldFolderData, t: TranslationDict, locale: 'pt-br' | 'en' | 'es'): string {
  const [sY, sM, sD] = folder.reference_start.slice(0, 10).split('-').map(Number);
  const [eY, eM, eD] = folder.reference_end.slice(0, 10).split('-').map(Number);
  if (!sY || !eY) return '';
  if (folder.tipo === 'MENSAL') {
    return new Intl.DateTimeFormat(intl(locale), {
      month: 'long',
      year: 'numeric',
    }).format(new Date(sY, sM - 1, 1));
  }
  if (eY === sY && eM === sM && eD === sD) {
    return new Intl.DateTimeFormat(intl(locale), {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date(sY, sM - 1, sD));
  }
  const from = new Intl.DateTimeFormat(intl(locale), { day: 'numeric', month: 'short' }).format(
    new Date(sY, sM - 1, sD)
  );
  const to = new Intl.DateTimeFormat(intl(locale), { day: 'numeric', month: 'short', year: 'numeric' }).format(
    new Date(eY, eM - 1, eD)
  );
  return `${from} – ${to}`;
}

// ---- Blocos dinâmicos -----------------------------------------------------
const ALL_BLOCKS: FolderBlockKey[] = [
  'programacao',
  'agenda',
  'avisos',
  'aniversariantes',
  'contatos',
  'dizimos',
  'links',
  'social',
  'oracao',
  'ficha_visitante',
  'cadastro',
  'anotacoes',
];

// Ordem padrão (reproduz o layout atual no fluxo de leitura Pág3→Pág4→Pág5→Pág6).
const DEFAULT_BLOCK_ORDER: FolderBlockKey[] = [
  'programacao',
  'agenda',
  'avisos',
  'aniversariantes',
  'contatos',
  'dizimos',
  'links',
  'social',
  'oracao',
  'ficha_visitante',
  'cadastro',
  'anotacoes',
];

const LEGACY_BLOCK_ALIASES: Record<string, FolderBlockKey> = {
  donations: 'dizimos',
  address: 'contatos',
};

function resolveBlocks(blocks?: Partial<Record<string, boolean>>): FolderBlocks {
  const out = {} as FolderBlocks;
  for (const key of ALL_BLOCKS) {
    let value = blocks?.[key];
    if (value === undefined) {
      const alias = Object.entries(LEGACY_BLOCK_ALIASES).find(([, v]) => v === key)?.[0];
      if (alias !== undefined) value = blocks?.[alias];
    }
    out[key] = value ?? true;
  }
  return out;
}

function resolveBlockOrder(order?: FolderBlockKey[]): FolderBlockKey[] {
  const list = (order || []).filter(
    (k): k is FolderBlockKey => (ALL_BLOCKS as string[]).includes(k)
  );
  for (const k of ALL_BLOCKS) {
    if (!list.includes(k)) list.push(k);
  }
  return list;
}

function fullAddress(church?: TrifoldChurch): string {
  if (!church) return '';
  const parts = [
    church.street ? [church.street, church.number].filter(Boolean).join(', ') : '',
    church.neighborhood || '',
    church.city ? [church.city, church.state].filter(Boolean).join(' - ') : '',
  ].filter(Boolean);
  return parts.join(', ');
}

// Tipos de link da igreja que compõem o bloco de Redes Sociais.
export const SOCIAL_LINK_TYPES = ['WHATSAPP', 'YOUTUBE', 'INSTAGRAM', 'CUSTOM'];

function socialTargets(
  church?: TrifoldChurch,
  social?: Record<string, boolean>
): TrifoldLink[] {
  return (church?.links || []).filter(
    (l) =>
      SOCIAL_LINK_TYPES.includes(l.link_type) &&
      social?.[l.link_type] !== false
  );
}

function qrEntries(folder: TrifoldFolderData, t: TranslationDict) {
  const qr = folder.qr;
  const norm = (item: FolderCultoQr['oracao']) => ({ ...item, url: absoluteUrl(item.url) });
  return {
    visita: { label: t.folders.qrVisita, ...norm(qr.visita) },
    oracao: { label: t.folders.qrOracao, ...norm(qr.oracao) },
    agenda: { label: t.folders.qrAgenda, ...norm(qr.agenda) },
    cadastro: { label: t.folders.qrCadastro, ...norm(qr.cadastro) },
  };
}

interface BlockContext {
  folder: TrifoldFolderData;
  church?: TrifoldChurch;
  qrs: ReturnType<typeof qrEntries>;
  t: TranslationDict;
  locale: 'pt-br' | 'en' | 'es';
  exportMode?: boolean;
  fillHeight?: number;
  design: ResolvedFolderDesign;
}

function AgendaGroup({
  dateKey,
  rows,
  ctx,
}: {
  dateKey: string;
  rows: FolderCultoRow[];
  ctx: BlockContext;
}) {
  const theme = useTrifoldTheme();
  const { t, locale, design } = ctx;
  const textStyle = resolveTextStyle(design.blockStyles.agenda, DEFAULT_BLOCK_STYLES.agenda);
  const rowSize = design.blockStyles.agenda.size;
  return (
    <div>
      <div
        style={{
          textTransform: 'uppercase',
          letterSpacing: 1,
          fontWeight: 700,
          fontSize: Math.max(9, rowSize - 2),
          color: theme.accent,
          marginBottom: 5,
          textAlign: 'left',
          fontFamily: textStyle.fontFamily,
        }}
      >
        {weekdayName(dateKey, locale)} · {shortDate(dateKey, locale)}
      </div>
      {rows.map((row) => (
        <div
          key={row.id}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '5px 0 5px 8px',
            borderLeft: `3px solid ${theme.accent}`,
            background: `${theme.accent}0d`,
            marginBottom: 6,
          }}
        >
          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              style={{
                fontWeight: 600,
                fontSize: rowSize,
                color: textStyle.color || theme.ink,
                fontFamily: textStyle.fontFamily,
              }}
            >
              {row.title ||
                t.cultosPage.serviceTypes[row.service_type] ||
                row.service_type_display}
            </div>
            {row.preacher && (
              <div
                style={{
                  fontSize: Math.max(8, rowSize - 2),
                  color: theme.muted,
                  fontFamily: textStyle.fontFamily,
                }}
              >
                {row.preacher}
              </div>
            )}
          </div>
          {row.start_time && (
            <div
              style={{
                fontSize: Math.max(9, rowSize - 0.5),
                fontWeight: 700,
                color: theme.accent,
                whiteSpace: 'nowrap',
                fontFamily: textStyle.fontFamily,
              }}
            >
              {fmtTime(row.start_time)}
              {row.end_time ? `–${fmtTime(row.end_time)}` : ''}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function BlockAgenda(ctx: BlockContext) {
  const theme = useTrifoldTheme();
  const { folder, qrs, t, design } = ctx;
  const textStyle = resolveTextStyle(design.blockStyles.agenda, DEFAULT_BLOCK_STYLES.agenda);
  const grouped = groupRowsByDate(folder.rows);
  return (
    <>
      <ColumnSection title={t.folders.agenda}>
        {Object.keys(grouped).length === 0 ? (
          <div style={{ color: theme.muted, fontSize: 12 }}>—</div>
        ) : (
          <div style={{ ...textStyle }}>
            {Object.entries(grouped).map(([dateKey, rows]) => (
              <AgendaGroup key={dateKey} dateKey={dateKey} rows={rows} ctx={ctx} />
            ))}
          </div>
        )}
      </ColumnSection>
      {qrs.agenda.enabled && qrs.agenda.url && (
        <div style={{ marginBottom: SECTION_GAP }}>
          <TrifoldQr label={qrs.agenda.label} url={qrs.agenda.url} shortUrl={qrs.agenda.url} />
        </div>
      )}
    </>
  );
}

function avisoItems(folder: TrifoldFolderData): FolderCultoAnuncioItem[] {
  return folder.anuncios.filter((a) => a.title || a.text);
}

function AvisoCard({
  item,
  text = item.text,
  showTitle = true,
  designStyle,
}: {
  item: FolderCultoAnuncioItem;
  text?: string;
  showTitle?: boolean;
  designStyle: FolderTextStyle;
}) {
  const theme = useTrifoldTheme();
  const resolvedStyle = resolveTextStyle(
    designStyle,
    DEFAULT_BLOCK_STYLES.avisos,
  );
  return (
    <div
      style={{
        padding: '8px 10px',
        borderRadius: 4,
        background: item.highlight ? `${theme.accent}12` : theme.surface,
        border: item.highlight ? `1px solid ${theme.accent}44` : `1px solid ${theme.line}`,
      }}
    >
      {showTitle && item.title && (
        <div
          style={{
            fontWeight: 700,
            fontSize: resolvedStyle.fontSize,
            fontFamily: resolvedStyle.fontFamily,
            color: resolvedStyle.color || theme.ink,
            marginBottom: 2,
            overflowWrap: 'anywhere',
          }}
        >
          {item.title}
        </div>
      )}
      {text &&
        (hasHtmlTags(text) ? (
          <div
            className="tfolder-prose"
            style={{
              ...resolvedStyle,
              lineHeight: 1.5,
              color: resolvedStyle.color || theme.muted,
              overflowWrap: 'anywhere',
              textAlign: 'left',
            }}
            dangerouslySetInnerHTML={{ __html: text }}
          />
        ) : (
          <div
            style={{
              ...resolvedStyle,
              lineHeight: 1.5,
              color: resolvedStyle.color || theme.muted,
            }}
          >
            {text}
          </div>
        ))}
    </div>
  );
}

function BlockAvisos({ folder, t, design }: BlockContext) {
  const anuncios = avisoItems(folder);
  if (anuncios.length === 0) return null;
  return (
    <ColumnSection title={t.folders.anuncios}>
      {anuncios.map((a, i) => (
        <div key={i} style={{ paddingBottom: 10 }}>
          <AvisoCard item={a} designStyle={design.blockStyles.avisos} />
        </div>
      ))}
    </ColumnSection>
  );
}

function AniversarianteRow({
  item,
  t,
  textStyle,
}: {
  item: FolderCultoAniversarianteItem;
  t: TranslationDict;
  textStyle?: React.CSSProperties;
}) {
  const theme = useTrifoldTheme();
  return (
    <div
      style={{
        ...textStyle,
        fontSize: textStyle?.fontSize ?? 12,
        padding: '3px 0',
        borderBottom: `1px dotted ${theme.line}`,
        overflowWrap: 'anywhere',
      }}
    >
      {fmtAnniversary(item, t)}
    </div>
  );
}

function BlockAniversariantes({ folder, t, design }: BlockContext) {
  const theme = useTrifoldTheme();
  const textStyle = resolveTextStyle(
    design.blockStyles.aniversariantes,
    DEFAULT_BLOCK_STYLES.aniversariantes,
  );
  if (folder.aniversariantes.length === 0) return null;
  return (
    <ColumnSection title={t.folders.aniversariantes}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '4px 16px', ...textStyle }}>
        {folder.aniversariantes.map((b, i) => (
          <div key={b.id ?? i} style={{ paddingBottom: 4 }}>
            <AniversarianteRow item={b} t={t} textStyle={textStyle} />
          </div>
        ))}
      </div>
    </ColumnSection>
  );
}

function programacaoItems(folder: TrifoldFolderData): FolderCultoProgramacaoItem[] {
  return folder.programacao.filter((p) => p.label || p.time);
}

function ProgramacaoRow({
  item,
  isLast,
  textStyle,
  size,
}: {
  item: FolderCultoProgramacaoItem;
  isLast: boolean;
  textStyle: React.CSSProperties;
  size: number;
}) {
  const theme = useTrifoldTheme();
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'baseline',
        gap: 10,
        padding: '6px 0',
        borderBottom: isLast ? 'none' : `1px solid ${theme.line}`,
      }}
    >
      {item.time ? (
        <span
          style={{
            width: 56,
            flexShrink: 0,
            fontWeight: 700,
            fontSize: Math.max(9, size - 0.5),
            color: theme.accent,
            fontFamily: textStyle.fontFamily,
          }}
        >
          {fmtTime(item.time)}
        </span>
      ) : (
        <span style={{ width: 56, flexShrink: 0 }} />
      )}
      <span
        style={{
          fontSize: size,
          lineHeight: 1.5,
          color: textStyle.color || theme.ink,
          fontFamily: textStyle.fontFamily,
        }}
      >
        {item.label}
      </span>
    </div>
  );
}

function BlockProgramacao({ folder, t, design }: BlockContext) {
  const theme = useTrifoldTheme();
  const items = programacaoItems(folder);
  const textStyle = resolveTextStyle(
    design.blockStyles.programacao,
    DEFAULT_BLOCK_STYLES.programacao,
  );
  return (
    <ColumnSection title={t.folders.programacao}>
      {items.length === 0 ? (
        <div style={{ color: theme.muted, fontSize: 12 }}>—</div>
      ) : (
        items.map((item, i) => (
          <ProgramacaoRow
            key={i}
            item={item}
            isLast={i === items.length - 1}
            textStyle={textStyle}
            size={design.blockStyles.programacao.size}
          />
        ))
      )}
    </ColumnSection>
  );
}

function BlockContatos({ church, qrs, t }: BlockContext) {
  const theme = useTrifoldTheme();
  const address = fullAddress(church);
  const whatsLink = (church?.links || []).find((l) => l.link_type === 'WHATSAPP');
  const wa = whatsappNumber(whatsLink);
  return (
    <ColumnSection title={t.folders.contact}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 15, color: theme.ink }}>
            {church?.name || ''}
          </div>
          {church?.phone && (
            <div style={{ fontSize: 13, color: theme.ink, marginTop: 2 }}>{church.phone}</div>
          )}
          {wa && <div style={{ fontSize: 13, color: theme.ink, marginTop: 2 }}>{wa}</div>}
          {address && (
            <div style={{ fontSize: 12, color: theme.muted, lineHeight: 1.5, marginTop: 4 }}>
              {address}
            </div>
          )}
        </div>
        {qrs.visita.enabled && qrs.visita.url && (
          <div style={{ width: 104, flexShrink: 0 }}>
            <TrifoldQr
              label={qrs.visita.label}
              url={qrs.visita.url}
              shortUrl={qrs.visita.url}
            />
          </div>
        )}
      </div>
    </ColumnSection>
  );
}

function BlockDizimos({ church, qrs, blocks, t }: BlockContext & { blocks: FolderBlocks }) {
  const theme = useTrifoldTheme();
  const address = fullAddress(church);
  const linksUrl = church?.slug
    ? absoluteUrl(`/p/${church.slug}`)
    : qrs.oracao.enabled && qrs.oracao.url
      ? qrs.oracao.url
      : '';
  const pixUrl =
    church?.default_pix_key && church.default_pix_key.trim()
      ? buildPixPayload({
          key: church.default_pix_key,
          pixType: church.default_pix_type,
          name: church.name || 'Igreja',
          city: church.city || 'Campina Grande',
        })
      : '';
  const donationQrUrl = pixUrl || (blocks.links ? '' : linksUrl);
  if (!church?.default_pix_key && !donationQrUrl) return null;
  return (
    <ColumnSection title={t.folders.donations}>
      <div
        style={{
          borderRadius: 8,
          border: `1px dashed ${theme.accent}55`,
          background: `${theme.accent}0d`,
          padding: 12,
          boxSizing: 'border-box',
          overflow: 'hidden',
          display: 'flex',
          gap: 12,
          alignItems: 'center',
        }}
      >
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontWeight: 800, fontSize: 13, color: theme.accent }}>
            {t.folders.pixKey}
          </div>
          {church?.default_pix_key && (
            <div
              style={{
                fontSize: 12,
                color: theme.ink,
                wordBreak: 'break-all',
                marginTop: 4,
                lineHeight: 1.45,
              }}
            >
              {church.default_pix_key}
            </div>
          )}
          {church?.default_pix_type && (
            <div style={{ fontSize: 10, color: theme.muted, marginTop: 2 }}>
              {church.default_pix_type}
            </div>
          )}
        </div>
        {donationQrUrl && (
          <div className="qrcode-mini" style={{ flexShrink: 0 }}>
            <QRCodeSVG value={donationQrUrl} size={72} fgColor="#111827" />
          </div>
        )}
      </div>
    </ColumnSection>
  );
}

function BlockLinks({ church, qrs, t }: BlockContext) {
  const theme = useTrifoldTheme();
  const linksUrl = church?.slug
    ? absoluteUrl(`/p/${church.slug}`)
    : qrs.oracao.enabled && qrs.oracao.url
      ? qrs.oracao.url
      : '';
  if (!linksUrl) return null;
  return (
    <ColumnSection title={t.folders.linksHub}>
      <TrifoldQr label={t.folders.linksHub} url={linksUrl} shortUrl={linksUrl} />
    </ColumnSection>
  );
}

function BlockSocial({ folder, church, t }: BlockContext) {
  const theme = useTrifoldTheme();
  const links = socialTargets(church, folder.social);
  if (links.length === 0) return null;
  return (
    <ColumnSection title={t.folders.social}>
      {links.map((link, i) => (
        <div key={i} style={{ marginBottom: 8 }}>
          <a
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            style={{ textDecoration: 'none', color: theme.ink }}
          >
            <div style={{ fontWeight: 700, fontSize: 13 }}>{link.title}</div>
            <div
              style={{
                fontSize: 10,
                color: theme.accent,
                wordBreak: 'break-all',
                lineHeight: 1.4,
              }}
            >
              {shortUrlDisplay(link.url)}
            </div>
          </a>
        </div>
      ))}
    </ColumnSection>
  );
}

function BlockOracao({ qrs, t, exportMode, fillHeight }: BlockContext) {
  const theme = useTrifoldTheme();
  const lineH = 26;
  const minLines = exportMode ? 8 : 6;
  let linesCount = minLines;
  if (fillHeight && fillHeight > 0) {
    const qrBlock = qrs.oracao.enabled && qrs.oracao.url ? 150 : 0;
    const inner = Math.max(0, fillHeight - 18 - 22 - 8 - 56 - qrBlock);
    linesCount = Math.max(minLines, Math.floor(inner / lineH));
  }
  const lines = Array.from({ length: linesCount });
  return (
    <>
      <ColumnSection title={t.folders.prayerRequestsBlockTitle}>
        <div style={{ borderRadius: 8, border: `1px solid ${theme.line}`, padding: '2px 12px' }}>
          {lines.map((_, i) => (
            <div
              key={i}
              style={{
                height: lineH,
                borderBottom: i < lines.length - 1 ? `1px dashed ${theme.line}` : 'none',
              }}
            />
          ))}
        </div>
      </ColumnSection>
      {qrs.oracao.enabled && qrs.oracao.url && (
        <div style={{ marginBottom: SECTION_GAP }}>
          <TrifoldQr label={qrs.oracao.label} url={qrs.oracao.url} shortUrl={qrs.oracao.url} />
        </div>
      )}
    </>
  );
}

function BlockAnotacoes({ t, exportMode, fillHeight }: BlockContext) {
  const theme = useTrifoldTheme();
  const lineH = 26;
  const minLines = exportMode ? 8 : 6;
  let linesCount = minLines;
  if (fillHeight && fillHeight > 0) {
    // ColumnSection: title~22 + marginBottom8 + content + section gap 18. Subtitle+box overhead ~56.
    const inner = Math.max(0, fillHeight - 18 - 22 - 8 - 56);
    linesCount = Math.max(minLines, Math.floor(inner / lineH));
  }
  const lines = Array.from({ length: linesCount });
  return (
    <ColumnSection title={t.folders.blockAnotacoes}>
      <div style={{ fontSize: 11, color: theme.muted, lineHeight: 1.5, marginBottom: 8 }}>
        {t.folders.notesSubtitle}
      </div>
      <div style={{ borderRadius: 8, border: `1px solid ${theme.line}`, padding: '2px 12px' }}>
        {lines.map((_, i) => (
          <div
            key={i}
            style={{
              height: lineH,
              borderBottom: i < lines.length - 1 ? `1px dashed ${theme.line}` : 'none',
            }}
          />
        ))}
      </div>
    </ColumnSection>
  );
}

function BlockFichaVisitante({ t }: BlockContext) {
  return (
    <DetachableBox t={t}>
      <ColumnSection title={t.folders.visitanteForm}>
        <FormLine label={t.folders.name} />
        <div style={{ display: 'flex', gap: 12, margin: '12px 0' }}>
          <FormLine label={t.folders.whatsapp} flex={3} />
          <FormLine label={t.folders.birthDate} flex={2} />
        </div>
        <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
          <FormLine label={t.folders.street} flex={4} />
          <FormLine label={t.folders.number} flex={1} />
        </div>
        <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
          <FormLine label={t.folders.neighborhood} flex={3} />
          <FormLine label={t.folders.cep} flex={2} />
        </div>
        <FormLine label={t.folders.complement} />
      </ColumnSection>
    </DetachableBox>
  );
}

function BlockCadastro({ qrs, t }: BlockContext) {
  const cadastro = qrs.cadastro;
  if (!cadastro.enabled || !cadastro.url) return null;
  return (
    <ColumnSection title={t.folders.qrCadastro}>
      <TrifoldQr label={cadastro.label} url={cadastro.url} shortUrl={cadastro.url} />
    </ColumnSection>
  );
}

function renderBlock(
  key: FolderBlockKey,
  ctx: BlockContext,
  blocks: FolderBlocks
): React.ReactElement | null {
  const args = { ...ctx, blocks };
  switch (key) {
    case 'programacao':
      return <BlockProgramacao {...args} />;
    case 'agenda':
      return <BlockAgenda {...args} />;
    case 'avisos':
      return <BlockAvisos {...args} />;
    case 'aniversariantes':
      return <BlockAniversariantes {...args} />;
    case 'contatos':
      return <BlockContatos {...args} />;
    case 'dizimos':
      return <BlockDizimos {...args} />;
    case 'links':
      return <BlockLinks {...args} />;
    case 'social':
      return <BlockSocial {...args} />;
    case 'oracao':
      return <BlockOracao {...args} />;
    case 'anotacoes':
      return <BlockAnotacoes {...args} />;
    case 'ficha_visitante':
      return <BlockFichaVisitante {...args} />;
    case 'cadastro':
      return <BlockCadastro {...args} />;
    default:
      return null;
  }
}

function blockHasContent(
  key: FolderBlockKey,
  ctx: BlockContext
): boolean {
  const { folder, church, qrs } = ctx;
  switch (key) {
    case 'programacao':
      return folder.programacao.some((p) => p.label || p.time);
    case 'agenda':
      return folder.rows.length > 0 || Boolean(qrs.agenda.enabled && qrs.agenda.url);
    case 'avisos':
      return folder.anuncios.some((a) => a.title || a.text);
    case 'aniversariantes':
      return folder.aniversariantes.length > 0;
    case 'oracao':
      return true;
    case 'anotacoes':
      return true;
    case 'ficha_visitante':
      return true;
    case 'cadastro':
      return Boolean(qrs.cadastro.enabled && qrs.cadastro.url);
    case 'dizimos':
      return Boolean(church && church.default_pix_key && church.default_pix_key.trim());
    case 'links':
      return Boolean(church && church.slug);
    case 'social':
      return socialTargets(church, folder.social).length > 0;
    case 'contatos':
      return Boolean(church);
    default:
      return false;
  }
}

const ARTICLE_NODE_GAP = 8;

function splitGap(key: FolderBlockKey): number {
  if (key === 'avisos') return 10;
  if (key === 'aniversariantes') return 4;
  if (key === 'agenda') return 12;
  return 0;
}

function splitBlockData(
  key: FolderBlockKey,
  ctx: BlockContext,
): { title: string; items: React.ReactNode[]; gap: number; after?: React.ReactNode } | null {
  const { folder, t, design, qrs } = ctx;
  if (key === 'avisos') {
    const items = avisoItems(folder).flatMap((item, index) => {
      const segments = parseHtmlNodes(item.text);
      if (segments.length === 0) {
        return [
          <AvisoCard
            key={`${index}-empty`}
            item={item}
            text=""
            designStyle={design.blockStyles.avisos}
          />,
        ];
      }
      return segments.map((segment, segmentIndex) => (
        <AvisoCard
          key={`${index}-${segmentIndex}`}
          item={item}
          text={segment}
          showTitle={segmentIndex === 0}
          designStyle={design.blockStyles.avisos}
        />
      ));
    });
    return { title: t.folders.anuncios, items, gap: splitGap(key) };
  }
  if (key === 'aniversariantes') {
    const textStyle = resolveTextStyle(
      design.blockStyles.aniversariantes,
      DEFAULT_BLOCK_STYLES.aniversariantes,
    );
    const items = folder.aniversariantes.map((item, index) => (
      <AniversarianteRow
        key={item.id ?? index}
        item={item}
        t={t}
        textStyle={textStyle}
      />
    ));
    return { title: t.folders.aniversariantes, items, gap: splitGap(key) };
  }
  if (key === 'programacao') {
    const source = programacaoItems(folder);
    const textStyle = resolveTextStyle(
      design.blockStyles.programacao,
      DEFAULT_BLOCK_STYLES.programacao,
    );
    const items = source.map((item, index) => (
      <ProgramacaoRow
        key={index}
        item={item}
        isLast={index === source.length - 1}
        textStyle={textStyle}
        size={design.blockStyles.programacao.size}
      />
    ));
    return { title: t.folders.programacao, items, gap: splitGap(key) };
  }
  if (key === 'agenda') {
    const grouped = Object.entries(groupRowsByDate(folder.rows));
    const items = grouped.map(([dateKey, rows]) => (
      <AgendaGroup key={dateKey} dateKey={dateKey} rows={rows} ctx={ctx} />
    ));
    const after =
      qrs.agenda.enabled && qrs.agenda.url ? (
        <div style={{ marginBottom: SECTION_GAP }}>
          <TrifoldQr label={qrs.agenda.label} url={qrs.agenda.url} shortUrl={qrs.agenda.url} />
        </div>
      ) : undefined;
    return { title: t.folders.agenda, items, gap: splitGap(key), after };
  }
  return null;
}

const FolderTrifold = forwardRef<HTMLDivElement, FolderTrifoldProps>(
  function FolderTrifold(
    {
      folder,
      church,
      t,
      locale,
      interactive,
      exportMode,
      previewScale,
      previewSide,
      onOverflowChange,
    },
    ref
  ) {
    const themeColor = folder.theme_color || church?.theme_color || '#1d4ed8';
    const theme = useMemo(
      () =>
        getTrifoldTheme(
          folder.cover_template ?? 1,
          themeColor,
          folder.background_color,
          folder.cover_font
        ),
      [folder.cover_template, themeColor, folder.background_color, folder.cover_font]
    );
    const design = useMemo(() => normalizeDesign(folder.design), [folder.design]);
    const { clean: cleanMessage, resolved: messageResolved } =
      useSanitizedHtml(folder.mensagem_pastoral);
    const avisoTexts = useMemo(
      () => folder.anuncios.map((item) => item.text || ''),
      [folder.anuncios],
    );
    const { clean: cleanAvisos, resolved: avisosResolved } = useSanitizedValues(avisoTexts);
    const displayFolder = useMemo<TrifoldFolderData>(
      () => ({
        ...folder,
        mensagem_pastoral: cleanMessage,
        anuncios: folder.anuncios.map((item, index) => ({
          ...item,
          text: cleanAvisos[index] ?? '',
        })),
      }),
      [folder, cleanMessage, cleanAvisos],
    );
    const [fontsSettled, setFontsSettled] = useState(false);
    useEffect(() => {
      let active = true;
      const settle = () => {
        if (!document.fonts?.ready) {
          if (active) setFontsSettled(true);
          return;
        }
        // Dois ciclos de `ready`: o primeiro pode resolver antes das fontes
        // do próprio trifold entrarem em carregamento no primeiro mount.
        document.fonts.ready.then(() => {
          document.fonts?.ready.then(() => {
            if (active) setFontsSettled(true);
          });
        });
      };
      settle();
      return () => {
        active = false;
      };
    }, []);
    const qrs = useMemo(() => qrEntries(displayFolder, t), [displayFolder, t]);
    const blocks = useMemo(() => resolveBlocks(displayFolder.blocks), [displayFolder.blocks]);
    const articleTextStyle = useMemo(
      () =>
        resolveTextStyle(
          design.blockStyles.mensagem_pastoral,
          DEFAULT_BLOCK_STYLES.mensagem_pastoral,
        ),
      [design],
    );
    const blockOrder = useMemo(
      () => resolveBlockOrder(displayFolder.block_order),
      [displayFolder.block_order]
    );
    const cultTag = displayFolder.service_type
      ? t.cultosPage.serviceTypes[displayFolder.service_type] || ''
      : '';

    const ctxBase: Omit<BlockContext, 'qrs'> = {
      folder: displayFolder,
      church,
      t,
      locale,
      exportMode,
      design,
    };
    const ctx: BlockContext = { ...ctxBase, qrs };
    const articleNodes = useMemo(() => parseHtmlNodes(cleanMessage), [cleanMessage]);
    const articleTitle = folder.article_title?.trim() || t.folders.mensagemPastoral;

    const activeKeys = useMemo(
      () =>
        blockOrder.filter(
          (key) => blocks[key] && blockHasContent(key, ctx)
        ),
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [blockOrder, blocks, displayFolder, church, qrs, t, locale, design]
    );

    const [assignment, setAssignment] = useState<FlowAssignment>(() => emptyAssignment());
    const [fillHeights, setFillHeights] = useState<Partial<Record<FolderBlockKey, number>>>({});
    const [overflow, setOverflow] = useState(false);
    const [measured, setMeasured] = useState(false);
    const measureRefs = useRef(new Map<string, HTMLDivElement | null>());
    const measureLayerRef = useRef<HTMLDivElement | null>(null);

    const measureKey = activeKeys.join('|');

    useLayoutEffect(() => {
      const refs = measureRefs.current;
      const headerHeight = (key: string) =>
        (refs.get(key)?.offsetHeight ?? 0) + 8;
      const articleMeasurement = {
        empty: articleNodes.length === 0,
        header: headerHeight('article:header'),
        items: articleNodes.map(
          (_, index) => refs.get(`article:node:${index}`)?.offsetHeight ?? 0,
        ),
      };
      const measurements: Partial<Record<FolderBlockKey, BlockMeasurement>> = {};
      for (const key of activeKeys) {
        const split = splitBlockData(key, ctx);
        if (split && split.items.length > 0) {
          measurements[key] = {
            splittable: true,
            whole: 0,
            header: headerHeight(`${key}:header`),
            items: split.items.map(
              (_, index) => refs.get(`${key}:item:${index}`)?.offsetHeight ?? 0,
            ),
          };
        } else {
          measurements[key] = {
            splittable: false,
            whole: (refs.get(key)?.offsetHeight ?? 0) + SECTION_GAP,
            header: 0,
            items: [],
          };
        }
      }
      const next = computeFolderLayout(
        measurements,
        articleMeasurement,
        activeKeys,
        COLUMN_CONTENT_H,
        SECTION_GAP,
      );
      setAssignment(next.assignment);
      setFillHeights(next.fill);
      setOverflow(next.overflow);
      setMeasured(true);
    }, [
      measureKey,
      displayFolder,
      church,
      qrs,
      t,
      locale,
      design,
      articleTextStyle,
      fontsSettled,
      articleNodes,
      activeKeys,
      blocks,
    ]);

    const ready = messageResolved && avisosResolved && fontsSettled && measured;

    useEffect(() => {
      onOverflowChange?.(overflow);
    }, [overflow, onOverflowChange]);

    const setMeasureRef = (key: string) => (el: HTMLDivElement | null) => {
      if (el) measureRefs.current.set(key, el);
      else measureRefs.current.delete(key);
    };

    const [scale, setScale] = useState(1);
    const outerRef = useRef<HTMLDivElement | null>(null);
    const setOuterRef = (el: HTMLDivElement | null) => {
      outerRef.current = el;
      if (typeof ref === 'function') ref(el);
      else if (ref) ref.current = el;
    };

    useLayoutEffect(() => {
      if (exportMode) {
        setScale(1);
        return;
      }
      const measure = () => {
        const el = outerRef.current;
        if (!el) return;
        if (previewScale) {
          setScale(Math.min(1, previewScale));
          return;
        }
        const fitWidth = el.clientWidth / SHEET_W;
        setScale(Math.max(0.15, Math.min(1, fitWidth)));
      };
      measure();
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }, [exportMode, previewScale]);

    const sheets = (
      <>
        {(!previewSide || previewSide === 'all' || previewSide === 'a') && (
          <Sheet
            exportMode={exportMode}
            sheetClass="folha-externa"
            pageBackground={design.page.background}
            pageImage={folder.page_bg_image}
          >
            <FragmentColumn
              fragments={assignment.outer0}
              ctx={ctx}
              blocks={blocks}
              fillHeights={fillHeights}
              articleTitle={articleTitle}
              articleNodes={articleNodes}
            />
            <FragmentColumn
              fragments={assignment.outer1}
              ctx={ctx}
              blocks={blocks}
              fillHeights={fillHeights}
              articleTitle={articleTitle}
              articleNodes={articleNodes}
            />
            <ColumnCapa
              folder={folder}
              church={church}
              cultTag={cultTag}
              t={t}
              locale={locale}
              design={design}
            />
          </Sheet>
        )}
        {(!previewSide || previewSide === 'all' || previewSide === 'b') && (
          <Sheet
            exportMode={exportMode}
            sheetClass="folha-interna"
            label={t.folders.sheetB}
            pageBackground={design.page.background}
            pageImage={folder.page_bg_image}
          >
            <ArticleSlotColumn
              fragments={assignment.article}
              ctx={ctx}
              articleTitle={articleTitle}
              articleNodes={articleNodes}
            />
            <FragmentColumn
              fragments={assignment.inner1}
              ctx={ctx}
              blocks={blocks}
              fillHeights={fillHeights}
              articleTitle={articleTitle}
              articleNodes={articleNodes}
            />
            <FragmentColumn
              fragments={assignment.inner2}
              ctx={ctx}
              blocks={blocks}
              fillHeights={fillHeights}
              articleTitle={articleTitle}
              articleNodes={articleNodes}
            />
          </Sheet>
        )}
        {(!previewSide || previewSide === 'all') && assignment.continuation.map((page, pageIndex) => (
          <Sheet
            key={`continuation-${pageIndex}`}
            exportMode={exportMode}
            sheetClass="folha-continuacao"
            label={`${t.folders.continued} ${pageIndex + 1}`}
            pageBackground={design.page.background}
            pageImage={folder.page_bg_image}
          >
            {page.map((fragments, columnIndex) => (
              <FragmentColumn
                key={`${pageIndex}-${columnIndex}`}
                fragments={fragments}
                ctx={ctx}
                blocks={blocks}
                fillHeights={fillHeights}
                articleTitle={articleTitle}
                articleNodes={articleNodes}
              />
            ))}
          </Sheet>
        ))}
      </>
    );
    const previewSheetCount =
      previewSide && previewSide !== 'all'
        ? 1
        : 2 + assignment.continuation.length;
    const scaledPreviewWidth =
      !exportMode && previewScale ? SHEET_W * scale : undefined;
    const scaledPreviewHeight =
      scaledPreviewWidth === undefined
        ? undefined
        : SHEET_H * previewSheetCount * scale;

    return (
      <div
        ref={setOuterRef}
        data-folder-ready={ready ? '1' : undefined}
        style={{
          width: exportMode ? SHEET_W : '100%',
          maxWidth: 'none',
          margin: '0 auto',
        }}
      >
        <TrifoldThemeContext.Provider value={theme}>
          <div
            style={{
              position: 'relative',
              width: scaledPreviewWidth,
              height: scaledPreviewHeight,
              margin: scaledPreviewWidth === undefined ? undefined : '0 auto',
            }}
          >
            <div
              className="trifold-scale"
              style={{
                position: scaledPreviewWidth === undefined ? undefined : 'absolute',
                top: 0,
                left: 0,
                transform: exportMode ? undefined : `scale(${scale})`,
                transformOrigin: 'top left',
                width: SHEET_W,
                transition: exportMode ? 'none' : 'transform 200ms ease',
                boxShadow: exportMode ? 'none' : '0 12px 34px rgba(0,0,0,0.18)',
              }}
            >
              <style>{TRIFOLD_PROSE}</style>
              <style>{TRIFOLD_THEME_CSS}</style>
              {sheets}
            </div>
            {!exportMode && overflow && (
              <div
                style={{
                  position: 'absolute',
                  top: 8,
                  left: 8,
                  zIndex: 6,
                  background: '#dc2626',
                  color: '#fff',
                  fontSize: 11,
                  fontWeight: 700,
                  borderRadius: 99,
                  padding: '4px 10px',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.25)',
                  pointerEvents: 'none',
                }}
              >
                {t.folders.layoutOverflow}
              </div>
            )}
          </div>

          {/* Camada de medição (fora do transform, invisível, sem data-folder-sheet) */}
          <div
            ref={measureLayerRef}
            aria-hidden="true"
            style={{
              position: 'fixed',
              left: -10000,
              top: 0,
              width: COLUMN_CONTENT_W,
              visibility: 'hidden',
              pointerEvents: 'none',
            }}
          >
            <div ref={setMeasureRef('article:header')}>
              <ColumnSection title={articleTitle}>
                <div />
              </ColumnSection>
            </div>
            {articleNodes.map((html, index) => (
              <div
                key={`article-${index}`}
                ref={setMeasureRef(`article:node:${index}`)}
                style={{ paddingBottom: ARTICLE_NODE_GAP }}
              >
                <div
                  className="tfolder-prose"
                  style={articleTextStyle}
                  dangerouslySetInnerHTML={{ __html: html }}
                />
              </div>
            ))}
            {activeKeys.map((key) => {
              const split = splitBlockData(key, ctx);
              if (split && split.items.length > 0) {
                return (
                  <div key={key}>
                    <div ref={setMeasureRef(`${key}:header`)}>
                      <ColumnSection title={split.title}>
                        <div />
                      </ColumnSection>
                    </div>
                    {split.items.map((node, index) => (
                      <div
                        key={index}
                        ref={setMeasureRef(`${key}:item:${index}`)}
                        style={{ paddingBottom: split.gap }}
                      >
                        {node}
                      </div>
                    ))}
                  </div>
                );
              }
              return (
                <div key={key} ref={setMeasureRef(key)}>
                  {renderBlock(key, ctx, blocks)}
                </div>
              );
            })}
          </div>
        </TrifoldThemeContext.Provider>

        {!exportMode && (
          <div
            className="trifold-spacer"
            style={{ height: (2 + assignment.continuation.length) * SHEET_H * scale }}
            aria-hidden="true"
          />
        )}
      </div>
    );
  }
);

function ArticleFragmentView({
  fragment,
  ctx,
  articleTitle,
  articleNodes,
}: {
  fragment: FlowFragment;
  ctx: BlockContext;
  articleTitle: string;
  articleNodes: string[];
}) {
  const textStyle = resolveTextStyle(
    ctx.design.blockStyles.mensagem_pastoral,
    DEFAULT_BLOCK_STYLES.mensagem_pastoral,
  );
  const start = fragment.itemStart ?? 0;
  const end = fragment.itemEnd ?? articleNodes.length;
  const nodes = articleNodes.slice(start, end);
  const title = fragment.continued
    ? `${articleTitle} ${ctx.t.folders.continued}`
    : articleTitle;
  return (
    <ColumnSection title={title}>
      <div className="tfolder-prose" style={{ ...textStyle }}>
        {nodes.map((html, index) => (
          <div
            key={index}
            style={{ paddingBottom: ARTICLE_NODE_GAP }}
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ))}
      </div>
    </ColumnSection>
  );
}

function ArticleSlotColumn({
  fragments,
  ctx,
  articleTitle,
  articleNodes,
}: {
  fragments: FlowFragment[];
  ctx: BlockContext;
  articleTitle: string;
  articleNodes: string[];
}) {
  const theme = useTrifoldTheme();
  return (
    <Column>
      {fragments.length > 0 ? (
        fragments.map((fragment, index) => (
          <ArticleFragmentView
            key={index}
            fragment={fragment}
            ctx={ctx}
            articleTitle={articleTitle}
            articleNodes={articleNodes}
          />
        ))
      ) : (
        <ColumnSection title={articleTitle}>
          <div style={{ color: theme.muted, fontSize: 12 }}>—</div>
        </ColumnSection>
      )}
    </Column>
  );
}

function SplitBlockFragmentView({
  fragment,
  ctx,
}: {
  fragment: FlowFragment;
  ctx: BlockContext;
}) {
  if (fragment.key === ARTICLE_KEY) return null;
  const split = splitBlockData(fragment.key, ctx);
  if (!split) return null;
  const start = fragment.itemStart ?? 0;
  const end = fragment.itemEnd ?? split.items.length;
  const items = split.items.slice(start, end);
  const isLast = end >= split.items.length;
  const title = fragment.continued
    ? `${split.title} ${ctx.t.folders.continued}`
    : split.title;
  return (
    <>
      <ColumnSection title={title}>
        {items.map((node, index) => (
          <div key={index} style={{ paddingBottom: split.gap }}>
            {node}
          </div>
        ))}
      </ColumnSection>
      {isLast && split.after}
    </>
  );
}

function FragmentColumn({
  fragments,
  ctx,
  blocks,
  fillHeights,
  articleTitle,
  articleNodes,
}: {
  fragments: FlowFragment[];
  ctx: BlockContext;
  blocks: FolderBlocks;
  fillHeights?: Partial<Record<FolderBlockKey, number>>;
  articleTitle: string;
  articleNodes: string[];
}) {
  return (
    <Column>
      {fragments.map((fragment, index) => {
        if (fragment.key === ARTICLE_KEY) {
          return (
            <ArticleFragmentView
              key={index}
              fragment={fragment}
              ctx={ctx}
              articleTitle={articleTitle}
              articleNodes={articleNodes}
            />
          );
        }
        if (fragment.whole) {
          return (
            <React.Fragment key={index}>
              {renderBlock(
                fragment.key,
                { ...ctx, fillHeight: fillHeights?.[fragment.key] },
                blocks,
              )}
            </React.Fragment>
          );
        }
        return <SplitBlockFragmentView key={index} fragment={fragment} ctx={ctx} />;
      })}
    </Column>
  );
}

function Sheet({
  exportMode,
  sheetClass,
  label,
  pageBackground,
  pageImage,
  children,
}: {
  exportMode?: boolean;
  sheetClass: string;
  label?: string;
  pageBackground?: FolderBackgroundDesign;
  pageImage?: string | null;
  children: React.ReactNode;
}) {
  const theme = useTrifoldTheme();
  const cssVars = {
    '--tf-ink': theme.ink,
    '--tf-muted': theme.muted,
    '--tf-line': theme.line,
    '--tf-accent': theme.accent,
    '--tf-heading-font': theme.headingFont,
    '--tf-body-font': theme.bodyFont,
  } as React.CSSProperties;
  const showImage = Boolean(
    pageBackground?.enabled && pageBackground.imageEnabled && pageImage,
  );
  const hasColor = Boolean(pageBackground?.enabled && pageBackground.color);
  const overlayOpacity = (100 - (pageBackground?.transparency ?? 0)) / 100;
  const background = showImage && hasColor ? pageBackground?.color : theme.pageBg;
  const showColor = hasColor && !showImage;
  return (
    <div
      data-folder-sheet
      className={sheetClass}
      style={{
        position: 'relative',
        width: SHEET_W,
        height: SHEET_H,
        background,
        overflow: 'hidden',
        fontFamily: theme.bodyFont,
        color: theme.ink,
        ...cssVars,
      }}
    >
      {showImage && pageImage && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 0,
            opacity: overlayOpacity,
            filter: pageBackground?.grayscale ? 'grayscale(1)' : undefined,
            backgroundImage: `url(${pageImage})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            pointerEvents: 'none',
          }}
        />
      )}
      {showColor && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 0,
            opacity: overlayOpacity,
            background: pageBackground?.color,
            pointerEvents: 'none',
          }}
        />
      )}
      {label && !exportMode && (
        <div
          style={{
            position: 'absolute',
            bottom: 6,
            right: 10,
            zIndex: 5,
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: 1,
            textTransform: 'uppercase',
            color: theme.muted,
          }}
        >
          {label}
        </div>
      )}
      <div style={{ position: 'relative', zIndex: 1, display: 'flex', height: '100%' }}>
        {children}
      </div>
      {!exportMode && (
        <>
          <FoldGuide x={33.333} />
          <FoldGuide x={66.666} />
        </>
      )}
    </div>
  );
}

function FoldGuide({ x }: { x: number }) {
  return (
    <div
      data-folder-guide
      aria-hidden="true"
      style={{
        position: 'absolute',
        top: 0,
        bottom: 0,
        left: `${x}%`,
        borderLeft: '2px dashed #94a3b8',
      }}
    />
  );
}

function Column({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: React.CSSProperties;
}) {
  return (
    <div
      style={{
        width: '33.333%',
        flexShrink: 0,
        padding: COLUMN_PAD,
        overflow: 'hidden',
        boxSizing: 'border-box',
        ...style,
      }}
    >
      {children}
    </div>
  );
}

function ColumnSection({
  title,
  children,
  style,
}: {
  title: string;
  children: React.ReactNode;
  style?: React.CSSProperties;
}) {
  const theme = useTrifoldTheme();
  return (
    <div style={{ marginBottom: SECTION_GAP, ...style }}>
      <div style={{ marginBottom: 8 }}>
        <span
          style={{
            textTransform: 'uppercase',
            letterSpacing: 1.5,
            fontWeight: 800,
            fontSize: 11,
            color: theme.accent,
          }}
        >
          {title}
        </span>
        <div style={{ height: 2, background: `${theme.accent}33`, marginTop: 4 }} />
      </div>
      {children}
    </div>
  );
}

function ScissorsIcon({ color }: { color: string }) {
  return (
    <svg
      width={12}
      height={12}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <circle cx="6" cy="6" r="3" />
      <circle cx="6" cy="18" r="3" />
      <line x1="20" y1="4" x2="8.12" y2="15.88" />
      <line x1="14.47" y1="14.48" x2="20" y2="20" />
      <line x1="8.12" y1="8.12" x2="12" y2="12" />
    </svg>
  );
}

function DetachableBox({
  t,
  children,
}: {
  t: TranslationDict;
  children: React.ReactNode;
}) {
  const theme = useTrifoldTheme();
  return (
    <div
      style={{
        position: 'relative',
        border: `2px dashed ${theme.muted}`,
        borderRadius: 10,
        padding: '12px 14px 10px',
        marginBottom: SECTION_GAP,
        marginTop: 6,
        background: theme.surface,
        boxSizing: 'border-box',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 5,
          marginBottom: 10,
          color: theme.muted,
        }}
      >
        <ScissorsIcon color={theme.muted} />
        <span
          style={{
            fontSize: 9,
            textTransform: 'uppercase',
            letterSpacing: 1.2,
            fontWeight: 700,
            color: theme.accent,
          }}
        >
          {t.folders.cutHere}
        </span>
      </div>
      {children}
    </div>
  );
}

function TrifoldQr({
  label,
  url,
  shortUrl,
  interactive,
}: {
  label: string;
  url: string;
  shortUrl: string;
  interactive?: boolean;
}) {
  const theme = useTrifoldTheme();
  const content = (
    <div
      style={{
        background: theme.surface,
        border: `1px solid ${theme.line}`,
        borderRadius: 8,
        padding: 10,
        textAlign: 'center',
        boxSizing: 'border-box',
        overflow: 'hidden',
      }}
    >
      <div className="qrcode-container">
        <QRCodeSVG value={url} size={90} fgColor="#111827" />
      </div>
      <div style={{ marginTop: 6, fontWeight: 700, fontSize: 11, color: theme.accent }}>{label}</div>
      <div
        style={{
          fontSize: 8.5,
          color: theme.muted,
          wordBreak: 'break-all',
          marginTop: 2,
          maxHeight: 20,
          overflow: 'hidden',
        }}
      >
        {shortUrl}
      </div>
    </div>
  );
  if (!interactive) return content;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
      {content}
    </a>
  );
}

function FormLine({
  label,
  flex = 1,
}: {
  label: string;
  flex?: number;
}) {
  const theme = useTrifoldTheme();
  return (
    <div style={{ flex, minWidth: 0 }}>
      <div
        style={{
          fontSize: 9,
          textTransform: 'uppercase',
          letterSpacing: 1,
          color: theme.muted,
          marginBottom: 2,
        }}
      >
        {label}
      </div>
      <div
        style={{
          borderBottom: `1px solid ${theme.line}`,
          height: 24,
          borderBottomStyle: 'dashed',
          borderBottomColor: `${theme.muted}66`,
        }}
      />
    </div>
  );
}

// ---- LADO A · col 3 (Pág 1 — Capa) ---------------------------------------
function ColumnCapa({
  folder,
  church,
  cultTag,
  t,
  locale,
  design,
}: {
  folder: TrifoldFolderData;
  church?: TrifoldChurch;
  cultTag: string;
  t: TranslationDict;
  locale: 'pt-br' | 'en' | 'es';
  design: ResolvedFolderDesign;
}) {
  const theme = useTrifoldTheme();
  const cov = theme.cover;
  const isClassic = (folder.cover_template ?? 1) === 1;
  const classic = design.classicCover;
  const period = periodLabel(folder, t, locale);
  const coverTime =
    folder.tipo === 'MENSAL'
      ? (folder.cover_show_time ?? true)
        ? fmtTime(folder.cover_time) || (folder.rows[0]?.start_time ? fmtTime(folder.rows[0].start_time) : '')
        : ''
      : folder.rows[0]?.start_time
        ? fmtTime(folder.rows[0].start_time)
        : '';
  const title = folder.title || t.folders.defaultTitle;
  const titleStyle = isClassic
    ? resolveTextStyle(classic.title, DEFAULT_CLASSIC_COVER.title ?? {}, 'heading')
    : undefined;
  const subtitleStyle = isClassic
    ? resolveTextStyle(classic.subtitle, DEFAULT_CLASSIC_COVER.subtitle ?? {}, 'body')
    : undefined;
  const titleFont = titleStyle?.fontFamily || theme.headingFont;
  const titleSize = titleStyle?.fontSize ?? 30;
  const titleColor = titleStyle?.color || cov.titleBoxInk;
  const showHeader = !isClassic || classic.showHeader;
  const showFooter = !isClassic || classic.showFooter;
  const showLogo = isClassic && classic.showLogo && Boolean(folder.cover_logo);
  const showCoverImage = Boolean(
    isClassic &&
      classic.background.enabled &&
      classic.background.imageEnabled &&
      folder.cover_bg_image,
  );
  const hasCoverColor = Boolean(
    isClassic && classic.background.enabled && classic.background.color,
  );
  const showCoverColor = Boolean(
    hasCoverColor && !showCoverImage,
  );
    const coverOverlayOpacity = (100 - classic.background.transparency) / 100;
    const coverBackground =
      showCoverImage && hasCoverColor ? classic.background.color : cov.background;

    const titleBlock = (
      <>
        {cultTag && (
          <div
            style={{
              background: cov.tagBg,
              color: cov.tagInk,
              border: `1px solid ${cov.tagBorder}`,
              borderRadius: 99,
              padding: '4px 14px',
              fontSize: 10.5,
              fontWeight: 700,
              letterSpacing: 1,
              textTransform: 'uppercase',
              marginBottom: 14,
            }}
          >
            {cultTag}
          </div>
        )}

        {cov.titleBox ? (
          <div
            style={{
              background: cov.titleBoxBg,
              color: titleColor,
              borderRadius: 16,
              padding: '16px 18px',
              fontSize: titleSize,
              fontWeight: 800,
              lineHeight: 1.2,
              fontFamily: titleFont,
              boxShadow: '0 6px 18px rgba(0,0,0,0.08)',
              maxWidth: '100%',
              boxSizing: 'border-box',
              overflowWrap: 'anywhere',
            }}
          >
            {title}
          </div>
        ) : (
          <div
            style={{
              fontFamily: titleFont,
              fontSize: titleSize,
              fontWeight: 700,
              lineHeight: 1.2,
              color: titleColor,
              overflowWrap: 'anywhere',
            }}
          >
            {title}
          </div>
        )}

      </>
    );
    const subtitlePositionStyle: React.CSSProperties = isClassic
      ? {
          position: 'absolute',
          left: `${classic.subtitleX}%`,
          top: `${classic.subtitleY}%`,
          width: `${classic.subtitleWidth}%`,
          transform: 'translate(-50%, -50%)',
          textAlign: 'center',
          zIndex: 2,
          boxSizing: 'border-box',
        }
      : { marginTop: 10 };
    const subtitleBlock = folder.subtitle ? (
      <div
        style={{
          fontSize: subtitleStyle?.fontSize ?? 12.5,
          fontFamily: subtitleStyle?.fontFamily,
          color: subtitleStyle?.color || cov.subInk,
          lineHeight: 1.45,
          overflowWrap: 'anywhere',
          ...subtitlePositionStyle,
        }}
      >
        {folder.subtitle}
      </div>
    ) : null;

    return (
    <Column
      style={{
        padding: 0,
        background: coverBackground,
        color: cov.ink,
        border: cov.frame,
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {showCoverImage && folder.cover_bg_image && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 0,
            backgroundImage: `url(${folder.cover_bg_image})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            opacity: coverOverlayOpacity,
            filter: classic.background.grayscale ? 'grayscale(1)' : undefined,
          }}
        />
      )}
      {showCoverColor && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 0,
            opacity: coverOverlayOpacity,
            background: classic.background.color,
          }}
        />
      )}
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {showLogo && folder.cover_logo && (
          <img
            src={folder.cover_logo}
            alt=""
            style={{
              position: 'absolute',
              left: `${classic.logoX}%`,
              top: `${classic.logoY}%`,
              width: `${classic.logoWidth}%`,
              transform: 'translate(-50%, -50%)',
              objectFit: 'contain',
              maxHeight: '34%',
              zIndex: 2,
              pointerEvents: 'none',
            }}
          />
        )}
        {showHeader && (
          <div
            style={{
              textAlign: 'center',
              padding: cov.band ? '24px 24px 18px' : '26px 24px 6px',
              background: cov.band ? '#1A365D' : 'transparent',
            }}
          >
            <div
              style={{
                letterSpacing: 2.5,
                textTransform: 'uppercase',
                fontSize: 11.5,
                fontWeight: 700,
                color: cov.nameInk,
                lineHeight: 1.4,
              }}
            >
              {church?.name || ''}
            </div>
          </div>
        )}

        {isClassic ? (
          <>
            <div style={{ flex: 1 }} />
            <div
              style={{
                position: 'absolute',
                left: `${classic.titleX}%`,
                top: `${classic.titleY}%`,
                width: `${classic.titleWidth}%`,
                transform: 'translate(-50%, -50%)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                textAlign: 'center',
                zIndex: 2,
                boxSizing: 'border-box',
              }}
            >
              {titleBlock}
            </div>
            {subtitleBlock}
          </>
        ) : (
          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              alignItems: 'center',
              padding: '8px 26px',
              textAlign: 'center',
            }}
          >
            {titleBlock}
            {subtitleBlock}
          </div>
        )}

        {showFooter && (
          <div style={{ padding: '0 26px 26px' }}>
            <div
              style={{
                background: cov.cardBg,
                border: `1px solid ${cov.cardBorder}`,
                borderRadius: 12,
                padding: '12px 14px',
                textAlign: 'center',
                color: cov.cardInk,
                boxSizing: 'border-box',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  fontSize: 11.5,
                  textTransform: 'uppercase',
                  letterSpacing: 1,
                  fontWeight: 700,
                }}
              >
                {period}
                {coverTime ? ` · ${coverTime}h` : ''}
              </div>
              {folder.versiculo && (
                <div
                  style={{
                    marginTop: 8,
                    fontSize: 12,
                    fontStyle: 'italic',
                    fontFamily: theme.headingFont,
                    lineHeight: 1.5,
                    color: cov.subInk,
                  }}
                >
                  “{folder.versiculo}”
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Column>
  );
}

function shortUrlDisplay(url: string): string {
  return url
    .replace(/^https?:\/\/(www\.)?/, '')
    .replace(/\/+$/, '')
    .slice(0, 40);
}

function whatsappNumber(link?: TrifoldLink): string {
  const raw = (link?.whatsapp_number || '').trim();
  if (raw) return raw;
  const match = (link?.url || '').match(/(\d{10,13})/);
  return match ? match[1] : '';
}

export function absoluteUrl(url: string | null | undefined): string {
  const value = (url || '').trim();
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return value;
  const base =
    (typeof window !== 'undefined' && window.location.origin) ||
    (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_APP_URL) ||
    '';
  if (!base) return value;
  return `${base.replace(/\/+$/, '')}/${value.replace(/^\/+/, '')}`;
}

function hexToRgb(hex: string): [number, number, number] | null {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  if (full.length !== 6) return null;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return null;
  return [(num >> 16) & 0xff, (num >> 8) & 0xff, num & 0xff];
}

// Escurece/clareia uma cor hex simples (aceita #rrggbb ou #rgb).
function shade(hex: string, percent: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  const mul = (100 + percent) / 100;
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v * mul)));
  return `#${rgb.map(clamp).map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function tint(hex: string, ratio: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  const mix = (a: number, b: number) => Math.round(a + (b - a) * ratio);
  const white = [255, 255, 255];
  return `#${rgb
    .map((v, i) => mix(v, white[i]))
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`;
}

export default FolderTrifold;