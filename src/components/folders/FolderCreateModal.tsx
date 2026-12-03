import React, { useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ActionIcon,
  Alert,
  Badge,
  Box,
  Button,
  Card,
  Collapse,
  ColorInput,
  FileInput,
  Group,
  Grid,
  Modal,
  Paper,
  SegmentedControl,
  Select,
  SimpleGrid,
  Slider,
  Stack,
  Stepper,
  Switch,
  Text,
  TextInput,
  UnstyledButton,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  IconAddressBook,
  IconBell,
  IconCake,
  IconCalendarEvent,
  IconCalendarPlus,
  IconCash,
  IconChevronDown,
  IconHeart,
  IconLink,
  IconList,
  IconNotes,
  IconPlus,
  IconShare,
  IconTrash,
  IconUser,
  IconUserPlus,
  IconWand,
} from '@tabler/icons-react';
import { RichText } from '../RichText';
import SortableBlockRow from './SortableBlockRow';
import MediaPickerModal from '../media/MediaPickerModal';
import FolderTrifold, {
  absoluteUrl,
  SOCIAL_LINK_TYPES,
  type TrifoldChurch,
  type TrifoldFolderData,
} from './FolderTrifold';
import {
  DEFAULT_BLOCK_STYLES,
  FONT_OPTIONS,
  normalizeDesign,
} from './folderDesign';
import type { FolderPreviewChurch } from './FolderPreview';
import { accountsApi, churchLinksApi } from '../../api/accounts';
import { boletimApi } from '../../api/boletim';
import { useLanguage } from '../../i18n';
import { useFeedback } from '../../hooks/useFeedback';
import { useIsCompactList } from '../../hooks/useListBreakpoint';
import type { PublicMediaEntry } from '../../server/publicMedia';
import type {
  FolderBlockKey,
  FolderBlocks,
  FolderCulto,
  FolderCultoAniversarianteItem,
  FolderCultoAnuncioItem,
  FolderCultoProgramacaoItem,
  FolderCultoQr,
  FolderCultoRow,
  FolderCultoServiceType,
  FolderCultoTipo,
  FolderClassicCoverDesign,
  FolderFontKey,
  FolderStyleableBlock,
  FolderTextStyle,
  FolderDesign,
} from '../../types';

interface DraftRow {
  id?: number;
  service_type: FolderCultoServiceType;
  date: string;
  start_time: string;
  end_time: string;
  title: string;
  preacher: string;
}

// Horário no padrão 24h (HH:MM). Os dígitos são digitados sem acolchoar
// (ex.: "2" → "2", "20" → "20", "20:0", "20:00").
function sanitizeTime(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  if (!digits) return '';
  const hh = digits.slice(0, 2);
  const mm = digits.length > 2 ? digits.slice(2, 4) : '';
  return mm ? `${hh}:${mm}` : hh;
}

// Completa o horário parcial para HH:MM antes de enviar (ex.: "19" → "19:00").
function normalizeTime(value: string | null | undefined): string {
  const digits = (value ?? '').replace(/\D/g, '');
  if (!digits) return '';
  const hh = digits.slice(0, 2).padStart(2, '0');
  const mm = digits.slice(2, 4).padStart(2, '0');
  return `${hh}:${mm}`;
}

// Soma minutos a um horário HH:MM, com volta de 24h.
function addMinutes(time: string, minutes: number): string {
  const [h, m] = normalizeTime(time).split(':').map(Number);
  const total = (((h * 60 + m + minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function templateOptions(t: any): { value: number; label: string }[] {
  return [
    { value: 1, label: t.folders.templateClassic },
    { value: 2, label: t.folders.templateModern },
    { value: 3, label: t.folders.templateElegant },
    { value: 4, label: t.folders.templateMinimal },
    { value: 5, label: t.folders.templateCustom },
  ];
}

function TemplateThumb({
  template,
  themeColor,
  backgroundColor,
}: {
  template: number;
  themeColor: string;
  backgroundColor: string;
}) {
  const base: React.CSSProperties = {
    height: 58,
    borderRadius: 8,
    overflow: 'hidden',
    boxSizing: 'border-box',
  };
  if (template === 1) {
    return (
      <div style={{ ...base, background: '#F8F9FA' }}>
        <div style={{ height: 18, background: '#1A365D' }} />
        <div style={{ padding: '7px 9px' }}>
          <div style={{ height: 6, width: '72%', background: '#1A365D', borderRadius: 3, marginBottom: 5 }} />
          <div style={{ height: 4, width: '45%', background: '#b8953f', borderRadius: 3 }} />
        </div>
      </div>
    );
  }
  if (template === 2) {
    return (
      <div style={{ ...base, background: `linear-gradient(160deg, ${themeColor}22, ${themeColor}55)` }}>
        <div style={{ height: 14, width: '78%', background: themeColor, borderRadius: 7, margin: '16px auto 0' }} />
        <div style={{ height: 4, width: '50%', background: themeColor, borderRadius: 3, margin: '7px auto 0', opacity: 0.5 }} />
      </div>
    );
  }
  if (template === 3) {
    return (
      <div style={{ ...base, background: 'linear-gradient(168deg, #2D3748, #1a202c)', padding: 6 }}>
        <div style={{ height: '100%', border: '1px solid #c9a22788', borderRadius: 6, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
          <div style={{ height: 5, width: '60%', background: '#c9a227', borderRadius: 3 }} />
          <div style={{ height: 4, width: '42%', background: '#7b2d3b', borderRadius: 3 }} />
        </div>
      </div>
    );
  }
  if (template === 4) {
    return (
      <div style={{ ...base, background: '#ffffff', border: '2px solid #111111', padding: 8 }}>
        <div style={{ height: 7, width: '72%', background: '#111111', borderRadius: 2, margin: '8px auto 5px' }} />
        <div style={{ height: 4, width: '50%', background: '#111111', borderRadius: 2, margin: '0 auto' }} />
      </div>
    );
  }
  return (
    <div style={{ ...base, background: backgroundColor || '#ffffff' }}>
      <div style={{ height: '100%', background: `linear-gradient(160deg, ${themeColor}, ${themeColor}cc)` }} />
    </div>
  );
}

export interface FolderDraft {
  tipo: FolderCultoTipo;
  referenceDate: string | null;
  title: string;
  subtitle: string;
  service_type: FolderCultoServiceType | '';
  versiculo: string;
  cover_template: number;
  theme_color: string;
  background_color: string;
  cover_font: string;
  cover_show_time: boolean;
  cover_time: string;
  design: FolderDesign;
  cover_logo: string | null;
  cover_bg_image: string | null;
  page_bg_image: string | null;
  mensagem_pastoral: string;
  article_title: string;
  programacao: FolderCultoProgramacaoItem[];
  anuncios: FolderCultoAnuncioItem[];
  aniversariantes: FolderCultoAniversarianteItem[];
  qr: FolderCultoQr;
  social: Record<string, boolean>;
  blocks: FolderBlocks;
  block_order: FolderBlockKey[];
  rows: DraftRow[];
}

interface FolderCreateModalProps {
  opened: boolean;
  onClose: () => void;
  folder?: FolderCulto | null;
  church?: FolderPreviewChurch;
  publicAssets?: PublicMediaEntry[];
  onSaved: (folder: FolderCulto) => void;
}

type FolderPreviewSide = 'all' | 'a' | 'b';

interface SectionCommand {
  expanded: boolean;
  version: number;
}

interface SectionControlContextValue {
  command: SectionCommand | null;
  setAll: (expanded: boolean) => void;
}

const SectionControlContext = React.createContext<SectionControlContextValue | null>(null);

function StepSections({ t, children }: { t: any; children: React.ReactNode }) {
  const [command, setCommand] = useState<SectionCommand | null>(null);
  const setAll = (expanded: boolean) =>
    setCommand((current) => ({
      expanded,
      version: (current?.version ?? 0) + 1,
    }));

  return (
    <SectionControlContext.Provider value={{ command, setAll }}>
      <Stack gap="sm">
        <Group justify="flex-end" gap="xs">
          <Button size="compact-xs" variant="subtle" onClick={() => setAll(true)}>
            {t.folders.expandAllSections}
          </Button>
          <Button size="compact-xs" variant="subtle" onClick={() => setAll(false)}>
            {t.folders.collapseAllSections}
          </Button>
        </Group>
        {children}
      </Stack>
    </SectionControlContext.Provider>
  );
}

function FolderSection({
  title,
  summary,
  defaultOpen = false,
  children,
}: {
  title: string;
  summary?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const context = useContext(SectionControlContext);
  const [opened, setOpened] = useState(defaultOpen);
  const contentId = useId();
  const command = context?.command;

  useEffect(() => {
    if (command) setOpened(command.expanded);
  }, [command]);

  return (
    <Paper withBorder radius="md" style={{ overflow: 'hidden' }}>
      <UnstyledButton
        type="button"
        aria-expanded={opened}
        aria-controls={contentId}
        onClick={() => setOpened((value) => !value)}
        style={{ display: 'block', width: '100%', padding: '10px 12px' }}
      >
        <Group justify="space-between" gap="sm" wrap="nowrap">
          <Group gap="xs" wrap="nowrap" style={{ minWidth: 0 }}>
            <Text size="sm" fw={600} ta="left">
              {title}
            </Text>
            {!opened && summary && (
              <Badge size="sm" variant="light" color="gray" style={{ maxWidth: 220 }}>
                {summary}
              </Badge>
            )}
          </Group>
          <IconChevronDown
            size={18}
            style={{
              flexShrink: 0,
              transform: opened ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 150ms ease',
            }}
          />
        </Group>
      </UnstyledButton>
      <Collapse expanded={opened} keepMounted>
        <Box id={contentId} px="sm" pb="sm">
          {children}
        </Box>
      </Collapse>
    </Paper>
  );
}

function FolderPreviewPane({
  folder,
  church,
  t,
  locale,
  side,
  setSide,
  zoom,
  setZoom,
  onOverflowChange,
}: {
  folder: TrifoldFolderData;
  church?: TrifoldChurch;
  t: any;
  locale: 'pt-br' | 'en' | 'es';
  side: FolderPreviewSide;
  setSide: (side: FolderPreviewSide) => void;
  zoom: number;
  setZoom: (zoom: number) => void;
  onOverflowChange: (overflow: boolean) => void;
}) {
  return (
    <Paper
      withBorder
      radius="md"
      p="sm"
      bg="var(--mantine-color-body)"
      style={{
        flex: '1 1 0%',
        width: '100%',
        height: '100%',
        minHeight: 0,
        minWidth: 0,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <Group justify="space-between" align="center" mb="xs" wrap="wrap">
        <Text size="xs" fw={600} c="dimmed">
          {t.folders.preview}
        </Text>
        <SegmentedControl
          size="xs"
          value={side}
          onChange={(value) => setSide(value as FolderPreviewSide)}
          data={[
            { value: 'all', label: t.folders.previewAll },
            { value: 'a', label: t.folders.sheetA },
            { value: 'b', label: t.folders.sheetB },
          ]}
        />
      </Group>
      <Group gap="sm" mb="xs">
        <Text size="xs" c="dimmed" style={{ whiteSpace: 'nowrap' }}>
          {t.folders.previewZoom}: {zoom}%
        </Text>
        <Slider
          min={25}
          max={70}
          step={5}
          value={zoom}
          onChange={setZoom}
          label={(value) => `${value}%`}
          style={{ flex: 1 }}
        />
      </Group>
      <Box
        style={{
          flex: '1 1 auto',
          minHeight: 0,
          minWidth: 0,
          overflow: 'auto',
          overscrollBehavior: 'contain',
          background: 'var(--mantine-color-body)',
        }}
      >
        <FolderTrifold
          folder={folder}
          church={church}
          t={t}
          locale={locale}
          previewScale={zoom / 100}
          previewSide={side}
          onOverflowChange={onOverflowChange}
        />
      </Box>
    </Paper>
  );
}

function PositionSlider({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
}) {
  return (
    <Box>
      <Text size="xs" c="dimmed" mb={4}>
        {label}: {value}%
      </Text>
      <Slider
        min={min}
        max={max}
        value={value}
        onChange={onChange}
        label={(nextValue) => `${nextValue}%`}
      />
    </Box>
  );
}

const SERVICE_TYPES: FolderCultoServiceType[] = [
  'CELEBRACAO',
  'DOUTRINA',
  'ORACAO',
  'VIGILIA',
  'CEIA',
  'ESCOLA_BIBLICA',
  'JOVENS',
  'OUTRO',
];

const EMPTY_QR: FolderCultoQr = {
  visita: { enabled: false, url: '' },
  oracao: { enabled: false, url: '' },
  agenda: { enabled: false, url: '' },
  cadastro: { enabled: false, url: '' },
};

const QR_KEYS: Array<keyof FolderCultoQr> = ['visita', 'oracao', 'agenda', 'cadastro'];

function normalizeQr(qr: FolderCultoQr): FolderCultoQr {
  return {
    visita: { ...qr.visita, url: absoluteUrl(qr.visita.url) },
    oracao: { ...qr.oracao, url: absoluteUrl(qr.oracao.url) },
    agenda: { ...qr.agenda, url: absoluteUrl(qr.agenda.url) },
    cadastro: { ...qr.cadastro, url: absoluteUrl(qr.cadastro.url) },
  };
}

const DEFAULT_BLOCKS: FolderBlocks = {
  programacao: true,
  agenda: true,
  avisos: true,
  aniversariantes: true,
  contatos: true,
  dizimos: true,
  links: true,
  social: true,
  oracao: true,
  ficha_visitante: true,
  cadastro: true,
  anotacoes: true,
};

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

function emptyDraft(): FolderDraft {
  return {
    tipo: 'MENSAL',
    referenceDate: toISO(new Date()),
    title: '',
    subtitle: '',
    service_type: '',
    versiculo: '',
    cover_template: 1,
    theme_color: '#1d4ed8',
    background_color: '#ffffff',
    cover_font: 'sans',
    cover_show_time: true,
    cover_time: '',
    design: normalizeDesign(undefined),
    cover_logo: null,
    cover_bg_image: null,
    page_bg_image: null,
    mensagem_pastoral: '',
    article_title: '',
    programacao: [],
    anuncios: [],
    aniversariantes: [],
    qr: JSON.parse(JSON.stringify(EMPTY_QR)),
    social: {},
    blocks: { ...DEFAULT_BLOCKS },
    block_order: [...DEFAULT_BLOCK_ORDER],
    rows: [],
  };
}

function toISO(date: Date | null): string {
  if (!date) return '';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function startOfWeek(date: Date): Date {
  const d = new Date(date);
  d.setDate(d.getDate() - d.getDay());
  return d;
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function lastDayOfMonth(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  return d;
}

function draftPeriod(draft: FolderDraft): { start: string; end: string } {
  if (!draft.referenceDate) return { start: '', end: '' };
  const parts = draft.referenceDate.split('-').map(Number);
  if (!parts[0]) return { start: '', end: '' };
  const base = new Date(parts[0], parts[1] - 1, parts[2] || 1);
  if (draft.tipo === 'MENSAL') {
    return { start: toISO(new Date(parts[0], parts[1] - 1, 1)), end: toISO(lastDayOfMonth(base)) };
  }
  const weekStart = startOfWeek(base);
  return { start: toISO(weekStart), end: toISO(addDays(weekStart, 6)) };
}

// Combina as flags antigas (donations/address) e novas em FolderBlocks.
function draftBlocks(src: Partial<Record<string, boolean>> | null | undefined): FolderBlocks {
  const merged = { ...DEFAULT_BLOCKS };
  const source = src || {};
  (Object.keys(DEFAULT_BLOCKS) as FolderBlockKey[]).forEach((key) => {
    if (typeof source[key] === 'boolean') merged[key] = source[key];
  });
  const legacy: Record<string, FolderBlockKey> = { donations: 'dizimos', address: 'contatos' };
  Object.entries(legacy).forEach(([oldKey, newKey]) => {
    if (typeof source[oldKey] === 'boolean' && typeof source[newKey] !== 'boolean') {
      merged[newKey] = source[oldKey];
    }
  });
  return merged;
}

function folderToDraft(folder: FolderCulto): FolderDraft {
  return {
    tipo: folder.tipo,
    referenceDate: folder.reference_start ? folder.reference_start.slice(0, 10) : toISO(new Date()),
    title: folder.title,
    subtitle: folder.subtitle,
    service_type: (folder.service_type || '') as FolderCultoServiceType | '',
    versiculo: folder.versiculo || '',
    cover_template: folder.cover_template,
    theme_color: folder.theme_color || '#1d4ed8',
    background_color: folder.background_color || '#ffffff',
    cover_font: folder.cover_font || 'sans',
    cover_show_time: folder.cover_show_time ?? true,
    cover_time: folder.cover_time ? folder.cover_time.slice(0, 5) : '',
    design: normalizeDesign(folder.design),
    cover_logo: folder.cover_logo ?? null,
    cover_bg_image: folder.cover_bg_image ?? null,
    page_bg_image: folder.page_bg_image ?? null,
    mensagem_pastoral: folder.mensagem_pastoral,
    article_title: folder.article_title || '',
    programacao: Array.isArray(folder.programacao) ? folder.programacao : [],
    anuncios: Array.isArray(folder.anuncios) ? folder.anuncios : [],
    aniversariantes: Array.isArray(folder.aniversariantes) ? folder.aniversariantes : [],
    qr: folder.qr ? normalizeQr(folder.qr) : JSON.parse(JSON.stringify(EMPTY_QR)),
    social: folder.social && typeof folder.social === 'object' ? { ...folder.social } : {},
    blocks: draftBlocks(folder.blocks),
    block_order:
      Array.isArray(folder.block_order) && folder.block_order.length
        ? [...folder.block_order]
        : [...DEFAULT_BLOCK_ORDER],
    rows: folder.rows.map((r) => ({
      id: r.id,
      service_type: r.service_type,
      date: r.date,
      start_time: r.start_time ? r.start_time.slice(0, 5) : '',
      end_time: r.end_time ? r.end_time.slice(0, 5) : '',
      title: r.title,
      preacher: r.preacher,
    })),
  };
}

export default function FolderCreateModal({
  opened,
  onClose,
  folder,
  church,
  publicAssets = [],
  onSaved,
}: FolderCreateModalProps) {
  const { t, locale } = useLanguage();
  const fb = useFeedback();
  const isCompact = useIsCompactList();
  const isEdit = Boolean(folder);
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<FolderDraft>(emptyDraft());
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [fetchingBirthdays, setFetchingBirthdays] = useState(false);
  const [layoutOverflow, setLayoutOverflow] = useState(false);
  const [scheduleBaseTime, setScheduleBaseTime] = useState('18:00');
  const [previewSide, setPreviewSide] = useState<FolderPreviewSide>('all');
  const [previewZoom, setPreviewZoom] = useState(45);
  const [mobilePane, setMobilePane] = useState<'editor' | 'preview'>('editor');
  const seeded = useRef(false);
  const [trifoldChurch, setTrifoldChurch] = useState<TrifoldChurch | undefined>(church);

  useEffect(() => {
    if (!opened) return;
    let active = true;
    Promise.all([
      churchLinksApi.config().catch(() => null),
      churchLinksApi.list().catch(() => []),
    ]).then(([config, links]) => {
      if (!active) return;
      setTrifoldChurch({
        ...(church ?? {}),
        slug: config?.slug,
        default_pix_key: config?.default_pix_key,
        default_pix_type: config?.default_pix_type,
        links: links.filter((l) => l.is_active),
      });
    });
    return () => {
      active = false;
    };
  }, [opened, church]);

  useEffect(() => {
    if (!opened) return;
    setDraft(folder ? folderToDraft(folder) : emptyDraft());
    setStep(0);
    setScheduleBaseTime(
      folder?.programacao?.[0]?.time ||
        folder?.rows?.[0]?.start_time?.slice(0, 5) ||
        '18:00',
    );
    if (!folder) {
      seeded.current = false;
      void seedQrUrls();
    }
  }, [opened, folder]);

  async function seedQrUrls() {
    if (seeded.current) return;
    seeded.current = true;
    try {
      const next = JSON.parse(JSON.stringify(EMPTY_QR)) as FolderCultoQr;
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const config = await churchLinksApi.config().catch(() => null);
      const calendarLink = await accountsApi.calendarPublicLink().catch(() => null);
      const formLink = await accountsApi.churchMemberFormLink().catch(() => null);
      if (config?.slug) next.oracao.url = `${origin}/p/${config.slug}`;
      if (calendarLink) next.agenda.url = absoluteUrl(calendarLink.url);
      if (formLink) next.cadastro.url = absoluteUrl(formLink.url);
      setDraft((d) => ({
        ...d,
        qr: {
          visita: d.qr.visita,
          oracao: { ...d.qr.oracao, url: d.qr.oracao.url || next.oracao.url },
          agenda: { ...d.qr.agenda, url: d.qr.agenda.url || next.agenda.url },
          cadastro: { ...d.qr.cadastro, url: d.qr.cadastro.url || next.cadastro.url },
        },
      }));
    } catch {
      /* defaults opcionais */
    }
  }

  const period = useMemo(() => draftPeriod(draft), [draft.tipo, draft.referenceDate]);

  const serviceTypeOptions = useMemo(
    () =>
      SERVICE_TYPES.map((value) => ({
        value,
        label: t.cultosPage.serviceTypes[value],
      })),
    [t]
  );

  const socialOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const link of trifoldChurch?.links ?? []) {
      if (SOCIAL_LINK_TYPES.includes(link.link_type) && !seen.has(link.link_type)) {
        seen.set(link.link_type, link.title);
      }
    }
    return [...seen].map(([type, title]) => ({ type, title }));
  }, [trifoldChurch]);

  const previewData = useMemo(
    () => ({
      tipo: draft.tipo,
      title: draft.title,
      subtitle: draft.subtitle,
      service_type: draft.service_type,
      versiculo: draft.versiculo,
      cover_template: draft.cover_template,
      theme_color: draft.theme_color,
      background_color: draft.background_color,
      cover_font: draft.cover_font,
      cover_show_time: draft.cover_show_time,
      cover_time: draft.cover_time,
      design: draft.design,
      cover_logo: draft.cover_logo,
      cover_bg_image: draft.cover_bg_image,
      page_bg_image: draft.page_bg_image,
      mensagem_pastoral: draft.mensagem_pastoral,
      article_title: draft.article_title,
      reference_start: period.start,
      reference_end: period.end,
      programacao: draft.programacao,
      anuncios: draft.anuncios,
      aniversariantes: draft.aniversariantes,
      qr: draft.qr,
      social: draft.social,
      blocks: draft.blocks,
      block_order: draft.block_order,
      rows: rowToPreview(draft.rows),
    }),
    [draft, period]
  );

  function canGoNext(stepIndex: number): boolean {
    if (stepIndex === 0) return Boolean(draft.referenceDate);
    return true;
  }

  async function handleSync() {
    if (!period.start || !period.end) return;
    setSyncing(true);
    try {
      if (folder) {
        const res = await boletimApi.syncEvents(folder.id);
        setDraft((d) => ({ ...d, rows: res.folder.rows.map(rowToDraft) }));
        fb.success(t.folders.syncDone.replace('{count}', String(res.created)));
      } else {
        const res = await boletimApi.previewSyncEvents(period.start, period.end);
        const mapped: DraftRow[] = res.rows.map((r) => ({
          service_type: r.service_type,
          date: r.date,
          start_time: r.start_time ? r.start_time.slice(0, 5) : '',
          end_time: r.end_time ? r.end_time.slice(0, 5) : '',
          title: r.title,
          preacher: r.preacher || '',
        }));
        const seen = new Set(draft.rows.map((r) => `${r.date}|${r.service_type}|${r.title}`));
        const added = mapped.filter((r) => !seen.has(`${r.date}|${r.service_type}|${r.title}`));
        setDraft((d) => ({ ...d, rows: [...d.rows, ...added] }));
        fb.success(t.folders.syncDone.replace('{count}', String(added.length)));
      }
    } catch (err) {
      fb.fromError(err);
    } finally {
      setSyncing(false);
    }
  }

  async function handleFetchBirthdays() {
    if (!period.start || !period.end) return;
    setFetchingBirthdays(true);
    try {
      const found = folder
        ? await boletimApi.birthdays(folder.id)
        : await boletimApi.previewBirthdays(period.start, period.end);
      const lookup = new Set(
        draft.aniversariantes.map((b) => `${b.name}|${b.day}|${b.month}`)
      );
      const added = found.filter(
        (b) => !lookup.has(`${b.name}|${b.day}|${b.month}`)
      );
      setDraft((d) => ({ ...d, aniversariantes: [...d.aniversariantes, ...added] }));
      fb.success(t.folders.birthdaysDone.replace('{count}', String(added.length)));
    } catch (err) {
      fb.fromError(err);
    } finally {
      setFetchingBirthdays(false);
    }
  }

  async function handleSave() {
    const { start, end } = period;
    if (!start) return;
    const payload = {
      tipo: draft.tipo,
      title: draft.title || t.folders.defaultTitle,
      subtitle: draft.subtitle,
      service_type: draft.service_type,
      versiculo: draft.versiculo,
      cover_template: draft.cover_template,
      theme_color: draft.theme_color,
      background_color: draft.background_color,
      cover_font: draft.cover_font,
      cover_show_time: draft.cover_show_time,
      cover_time: normalizeTime(draft.cover_time),
      design: draft.design,
      cover_logo: draft.cover_logo,
      cover_bg_image: draft.cover_bg_image,
      page_bg_image: draft.page_bg_image,
      mensagem_pastoral: draft.mensagem_pastoral,
      article_title: draft.article_title,
      reference_start: start,
      reference_end: end,
      programacao: draft.programacao.map((p) => ({
        time: normalizeTime(p.time),
        label: p.label,
      })),
      anuncios: draft.anuncios,
      aniversariantes: draft.aniversariantes,
      qr: normalizeQr(draft.qr),
      social: draft.social,
      blocks: draft.blocks,
      block_order: draft.block_order,
      rows: draft.rows.map((r, idx) => ({
        service_type: r.service_type,
        date: r.date,
        start_time: normalizeTime(r.start_time) || null,
        end_time: normalizeTime(r.end_time) || null,
        title: r.title,
        preacher: r.preacher,
        sort_order: idx,
      })),
    };
    setSaving(true);
    try {
      const saved = folder
        ? await boletimApi.update(folder.id, payload)
        : await boletimApi.create(payload);
      fb.savedWithName(saved.title);
      onSaved(saved);
      onClose();
    } catch (err) {
      fb.fromError(err, t.common.toast.saveFailed);
    } finally {
      setSaving(false);
    }
  }

  const content = [
    <PeriodStep
      key="period"
      t={t}
      draft={draft}
      setDraft={setDraft}
      period={period}
    />,
    <ContentStep
      key="content"
      t={t}
      draft={draft}
      setDraft={setDraft}
      serviceTypeOptions={serviceTypeOptions}
    />,
    <DesignStep
        key="design"
        t={t}
        draft={draft}
        setDraft={setDraft}
        publicAssets={publicAssets}
        onError={(error) => fb.fromError(error)}
      />,
    <ScheduleStep
      key="schedule"
      t={t}
      draft={draft}
      setDraft={setDraft}
      serviceTypeOptions={serviceTypeOptions}
      syncing={syncing}
      canSync={Boolean(period.start && period.end)}
      baseTime={scheduleBaseTime}
      setBaseTime={setScheduleBaseTime}
      onSync={handleSync}
    />,
    <FinalizeStep
      key="finalize"
      t={t}
      draft={draft}
      setDraft={setDraft}
      socialOptions={socialOptions}
      fetchingBirthdays={fetchingBirthdays}
      canFetchBirthdays={Boolean(period.start && period.end)}
      onFetchBirthdays={handleFetchBirthdays}
    />,
    <LayoutStep
      key="layout"
      t={t}
      draft={draft}
      setDraft={setDraft}
      overflow={layoutOverflow}
    />,
  ];

  const goToStep = (nextStep: number) => {
    setStep(nextStep);
    setMobilePane('editor');
  };

  const previewProps = {
    folder: previewData,
    church: trifoldChurch,
    t,
    locale,
    side: previewSide,
    setSide: setPreviewSide,
    zoom: previewZoom,
    setZoom: setPreviewZoom,
    onOverflowChange: setLayoutOverflow,
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={<Text fw={700} size="lg">{isEdit ? t.folders.editFolder : t.folders.new}</Text>}
      size="100%"
      closeOnClickOutside={false}
      centered
      fullScreen={isCompact}
      styles={{
        content: {
          height: isCompact ? '100dvh' : 'min(88vh, 900px)',
          maxHeight: '100dvh',
          minHeight: 0,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        },
        header: { flexShrink: 0 },
        body: {
          flex: '1 1 auto',
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        },
      }}
    >
      <Box
        style={{
          display: 'grid',
          gridTemplateColumns: isCompact ? 'minmax(0, 1fr)' : 'repeat(2, minmax(0, 1fr))',
          gridTemplateRows: 'minmax(0, 1fr)',
          gap: 'var(--mantine-spacing-sm)',
          flex: '1 1 0%',
          height: '100%',
          minHeight: 0,
          overflow: 'hidden',
        }}
      >
        <Box
          style={{
            height: '100%',
            minHeight: 0,
            minWidth: 0,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <Stack gap="sm" style={{ flex: '1 1 auto', height: '100%', minHeight: 0, width: '100%' }}>
            <Stepper
              active={step}
              onStepClick={goToStep}
              size="xs"
              color="teal"
              wrap
              style={{ flex: '0 0 auto', width: '100%' }}
            >
              <Stepper.Step label={t.folders.stepPeriod} allowStepSelect />
              <Stepper.Step label={t.folders.stepContent} allowStepSelect />
              <Stepper.Step label={t.folders.stepDesign} allowStepSelect />
              <Stepper.Step label={t.folders.stepSchedule} allowStepSelect />
              <Stepper.Step label={t.folders.stepFinalize} allowStepSelect />
              <Stepper.Step label={t.folders.stepLayout} allowStepSelect />
            </Stepper>

            {isCompact && (
              <SegmentedControl
                fullWidth
                value={mobilePane}
                onChange={(value) => setMobilePane(value as 'editor' | 'preview')}
                data={[
                  { value: 'editor', label: t.folders.previewEditor },
                  { value: 'preview', label: t.folders.preview },
                ]}
              />
            )}

            <Box
              style={{
                flex: '1 1 0%',
                width: '100%',
                minHeight: 0,
                overflowY: 'auto',
                overflowX: 'hidden',
                WebkitOverflowScrolling: 'touch',
                overscrollBehavior: 'contain',
                display: isCompact && mobilePane === 'preview' ? 'none' : undefined,
              }}
            >
              {content[step]}
            </Box>

            {isCompact && mobilePane === 'preview' && (
              <Box style={{ flex: '1 1 auto', minHeight: 0, overflow: 'hidden' }}>
                <FolderPreviewPane {...previewProps} />
              </Box>
            )}

            <Group justify="space-between" wrap="wrap" style={{ flex: '0 0 auto' }}>
              <Button
                variant="light"
                disabled={step === 0}
                onClick={() => goToStep(step - 1)}
              >
                {t.common.back}
              </Button>
              {step < 5 ? (
                <Button onClick={() => canGoNext(step) && goToStep(step + 1)}>
                  {t.common.next}
                </Button>
              ) : (
                <Button loading={saving} onClick={handleSave}>
                  {isEdit ? t.folders.save : t.folders.create}
                </Button>
              )}
            </Group>
          </Stack>
        </Box>
        <Box
          style={{
            display: isCompact ? 'none' : 'flex',
            height: '100%',
            minHeight: 0,
            minWidth: 0,
            overflow: 'hidden',
            flexDirection: 'column',
          }}
        >
          <FolderPreviewPane {...previewProps} />
        </Box>
      </Box>
    </Modal>
  );
}

function PeriodStep({
  t,
  draft,
  setDraft,
  period,
}: {
  t: any;
  draft: FolderDraft;
  setDraft: React.Dispatch<React.SetStateAction<FolderDraft>>;
  period: { start: string; end: string };
}) {
  return (
    <StepSections t={t}>
      <FolderSection
        title={t.folders.reference}
        summary={period.start ? formatPeriod(period.start, period.end) : t.folders.referenceDate}
        defaultOpen
      >
        <Stack gap="md">
          <Box>
            <Text size="sm" fw={500} mb={4}>
              {t.folders.tipoLabel}
            </Text>
            <SegmentedControl
              fullWidth
              value={draft.tipo}
              onChange={(v) => setDraft((d) => ({ ...d, tipo: v as FolderCultoTipo }))}
              data={[
                { value: 'MENSAL', label: t.folders.mensal },
                { value: 'SEMANAL', label: t.folders.semanal },
              ]}
            />
          </Box>
          <DateInput
            label={t.folders.referenceDate}
            description={t.folders.referenceHint}
            valueFormat="DD/MM/YYYY"
            value={draft.referenceDate}
            onChange={(v) => setDraft((d) => ({ ...d, referenceDate: v }))}
            required
          />
          {period.start && (
            <Paper withBorder p="xs" radius="md" bg="var(--mantine-color-body)">
              <Text size="xs" c="dimmed" fw={600}>
                {t.folders.reference}
              </Text>
              <Text size="sm" fw={500}>
                {formatPeriod(period.start, period.end)}
              </Text>
            </Paper>
          )}
        </Stack>
      </FolderSection>
    </StepSections>
  );
}

function ContentStep({
  t,
  draft,
  setDraft,
  serviceTypeOptions,
}: {
  t: any;
  draft: FolderDraft;
  setDraft: React.Dispatch<React.SetStateAction<FolderDraft>>;
  serviceTypeOptions: { value: string; label: string }[];
}) {
  const activeTemplate =
    templateOptions(t).find((option) => option.value === draft.cover_template)?.label ?? '';

  return (
    <StepSections t={t}>
      <FolderSection
        title={t.folders.coverDetails}
        summary={draft.title || t.folders.defaultTitle}
        defaultOpen
      >
        <Stack gap="md">
          <Select
            label={t.folders.serviceType}
            description={t.folders.serviceTypeCoverHint}
            data={[{ value: '', label: t.folders.serviceTypeNone }, ...serviceTypeOptions]}
            value={draft.service_type}
            onChange={(v) =>
              setDraft((d) => ({ ...d, service_type: (v as FolderCultoServiceType) || '' }))
            }
            allowDeselect={false}
          />
          <TextInput
            label={t.folders.titleLabel}
            placeholder={t.folders.titlePlaceholder}
            value={draft.title}
            onChange={(e) => setDraft((d) => ({ ...d, title: e.currentTarget.value }))}
          />
          <TextInput
            label={t.folders.subtitleLabel}
            placeholder={t.folders.subtitlePlaceholder}
            value={draft.subtitle}
            onChange={(e) => setDraft((d) => ({ ...d, subtitle: e.currentTarget.value }))}
          />
          <TextInput
            label={t.folders.versiculoLabel}
            placeholder={t.folders.versiculoPlaceholder}
            value={draft.versiculo}
            onChange={(e) => setDraft((d) => ({ ...d, versiculo: e.currentTarget.value }))}
          />
          {draft.tipo === 'MENSAL' && (
            <Box>
              <Switch
                label={t.folders.coverShowTime}
                checked={draft.cover_show_time}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, cover_show_time: e.currentTarget.checked }))
                }
              />
              {draft.cover_show_time && (
                <TextInput
                  mt="xs"
                  label={t.folders.coverTime}
                  description={t.folders.coverTimeHint}
                  placeholder="19:00"
                  inputMode="numeric"
                  maxLength={5}
                  value={draft.cover_time}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, cover_time: sanitizeTime(e.currentTarget.value) }))
                  }
                />
              )}
            </Box>
          )}
        </Stack>
      </FolderSection>

      <FolderSection title={t.folders.coverTemplate} summary={activeTemplate}>
        <Box>
          <SimpleGrid cols={{ base: 2, sm: 3, lg: 5 }} spacing="sm">
            {templateOptions(t).map((opt) => {
              const active = draft.cover_template === opt.value;
              return (
                <Card
                  key={opt.value}
                  withBorder
                  radius="md"
                  padding="xs"
                  onClick={() => setDraft((d) => ({ ...d, cover_template: opt.value }))}
                  style={{
                    cursor: 'pointer',
                    position: 'relative',
                    borderColor: active ? 'var(--mantine-color-teal-5)' : undefined,
                    borderWidth: active ? 2 : 1,
                    background: active ? 'var(--mantine-color-teal-light)' : undefined,
                  }}
                >
                  <TemplateThumb
                    template={opt.value}
                    themeColor={draft.theme_color}
                    backgroundColor={draft.background_color}
                  />
                  <Text size="xs" fw={active ? 700 : 500} mt={6} ta="center" lineClamp={1}>
                    {opt.label}
                  </Text>
                  {active && (
                    <Badge
                      size="xs"
                      color="teal"
                      variant="filled"
                      style={{ position: 'absolute', top: 6, right: 6 }}
                    >
                      {t.folders.selected}
                    </Badge>
                  )}
                </Card>
              );
            })}
          </SimpleGrid>
          {draft.cover_template === 5 && (
            <Stack gap="sm" mt="sm">
              <Group grow align="flex-start">
                <ColorInput
                  label={t.folders.themeColor}
                  value={draft.theme_color}
                  onChange={(v) => setDraft((d) => ({ ...d, theme_color: v }))}
                  swatches={['#1d4ed8', '#0f766e', '#15803d', '#b45309', '#7c3aed', '#9d174d', '#111827']}
                />
                <ColorInput
                  label={t.folders.backgroundColor}
                  value={draft.background_color}
                  onChange={(v) => setDraft((d) => ({ ...d, background_color: v }))}
                  swatches={['#ffffff', '#F8F9FA', '#f1f3f5', '#fff4e6', '#e7f5ff', '#ebfbee', '#f8f0fc']}
                />
              </Group>
              <Select
                label={t.folders.fontFamily}
                value={draft.cover_font}
                onChange={(v) => setDraft((d) => ({ ...d, cover_font: v || 'sans' }))}
                data={[
                  { value: 'sans', label: t.folders.fontSans },
                  { value: 'serif', label: t.folders.fontSerif },
                  { value: 'mono', label: t.folders.fontMono },
                  { value: 'condensed', label: t.folders.fontCondensed },
                ]}
                allowDeselect={false}
              />
            </Stack>
          )}
        </Box>
      </FolderSection>

      <FolderSection title={t.folders.articleSection} summary={draft.article_title}>
        <TextInput
          label={t.folders.articleLabel}
          placeholder={t.folders.articlePlaceholder}
          value={draft.article_title}
          onChange={(e) => setDraft((d) => ({ ...d, article_title: e.currentTarget.value }))}
          mb="xs"
        />
        <RichText
          value={draft.mensagem_pastoral}
          onChange={(html) => setDraft((d) => ({ ...d, mensagem_pastoral: html }))}
        />
      </FolderSection>
    </StepSections>
  );
}

function DesignStep({
  t,
  draft,
  setDraft,
  onError,
  publicAssets = [],
}: {
  t: any;
  draft: FolderDraft;
  setDraft: React.Dispatch<React.SetStateAction<FolderDraft>>;
  onError: (error: unknown) => void;
  publicAssets?: PublicMediaEntry[];
}) {
  const design = normalizeDesign(draft.design);
  const updateCover = (
    patch: Partial<FolderClassicCoverDesign>,
  ) => {
    setDraft((current) => {
      const currentDesign = normalizeDesign(current.design);
      return {
        ...current,
        design: {
          ...current.design,
          classicCover: { ...currentDesign.classicCover, ...patch },
        },
      };
    });
  };
  const updatePageBackground = (
    background: typeof design.page.background,
  ) => {
    setDraft((current) => {
      const currentDesign = normalizeDesign(current.design);
      return {
        ...current,
        design: {
          ...current.design,
          page: { ...currentDesign.page, background },
        },
      };
    });
  };
  const updateBlockStyle = (
    key: FolderStyleableBlock,
    style: FolderTextStyle,
  ) => {
    setDraft((current) => {
      const currentDesign = normalizeDesign(current.design);
      return {
        ...current,
        design: {
          ...current.design,
          blockStyles: { ...currentDesign.blockStyles, [key]: style },
        },
      };
    });
  };
  const updateCoverBackground = (
    background: typeof design.classicCover.background,
  ) => updateCover({ background });

  const blockStyleOptions: { key: FolderStyleableBlock; label: string; min: number; max: number }[] = [
    { key: 'mensagem_pastoral', label: t.folders.mensagemPastoral, min: 8, max: 24 },
    { key: 'avisos', label: t.folders.anuncios, min: 8, max: 24 },
    { key: 'aniversariantes', label: t.folders.aniversariantes, min: 8, max: 24 },
    { key: 'programacao', label: t.folders.programacao, min: 8, max: 24 },
    { key: 'agenda', label: t.folders.agenda, min: 8, max: 24 },
  ];

  const coverSummary = [
    design.classicCover.showHeader && t.folders.showHeader,
    design.classicCover.showFooter && t.folders.showFooter,
    design.classicCover.showLogo && t.folders.showLogo,
  ]
    .filter(Boolean)
    .join(' · ');
  const titleSummary = `${design.classicCover.title.size}px · X ${design.classicCover.titleX}% · Y ${design.classicCover.titleY}%`;
  const subtitleSummary = `${design.classicCover.subtitle.size}px · X ${design.classicCover.subtitleX}% · Y ${design.classicCover.subtitleY}%`;

  return (
    <StepSections t={t}>
      {draft.cover_template === 1 && (
        <>
          <FolderSection title={t.folders.coverHeaderLogo} summary={coverSummary} defaultOpen>
            <Stack gap="sm">
              <Group grow>
                <Switch
                  label={t.folders.showHeader}
                  checked={design.classicCover.showHeader}
                  onChange={(event) => updateCover({ showHeader: event.currentTarget.checked })}
                />
                <Switch
                  label={t.folders.showFooter}
                  checked={design.classicCover.showFooter}
                  onChange={(event) => updateCover({ showFooter: event.currentTarget.checked })}
                />
              </Group>
              <Switch
                label={t.folders.showLogo}
                checked={design.classicCover.showLogo}
                onChange={(event) => updateCover({ showLogo: event.currentTarget.checked })}
              />
              {design.classicCover.showLogo && (
                <Stack gap="xs">
                  <ImageUploadField
                    label={t.folders.uploadLogo}
                    value={draft.cover_logo}
                    onChange={(cover_logo) =>
                      setDraft((current) => ({ ...current, cover_logo }))
                    }
                    onError={onError}
                    publicAssets={publicAssets}
                    t={t}
                  />
                  <PositionSlider
                    label={t.folders.logoPositionX}
                    value={design.classicCover.logoX}
                    onChange={(logoX) => updateCover({ logoX })}
                  />
                  <PositionSlider
                    label={t.folders.logoPositionY}
                    value={design.classicCover.logoY}
                    onChange={(logoY) => updateCover({ logoY })}
                  />
                  <PositionSlider
                    label={t.folders.logoWidth}
                    value={design.classicCover.logoWidth}
                    min={10}
                    onChange={(logoWidth) => updateCover({ logoWidth })}
                  />
                </Stack>
              )}
              <BackgroundControls
                label={t.folders.showCoverBackground}
                background={design.classicCover.background}
                image={draft.cover_bg_image}
                onBackgroundChange={updateCoverBackground}
                onImageChange={(cover_bg_image) =>
                  setDraft((current) => ({ ...current, cover_bg_image }))
                }
                onError={onError}
                publicAssets={publicAssets}
                t={t}
              />
            </Stack>
          </FolderSection>

          <FolderSection title={t.folders.coverTitleStyle} summary={titleSummary}>
            <Stack gap="sm">
              <TextStyleControls
                label={t.folders.coverTitleStyle}
                style={design.classicCover.title}
                min={16}
                max={48}
                onChange={(title) => updateCover({ title })}
                t={t}
              />
              <PositionSlider
                label={t.folders.titlePositionX}
                value={design.classicCover.titleX}
                onChange={(titleX) => updateCover({ titleX })}
              />
              <PositionSlider
                label={t.folders.titlePositionY}
                value={design.classicCover.titleY}
                onChange={(titleY) => updateCover({ titleY })}
              />
              <PositionSlider
                label={t.folders.titleWidth}
                value={design.classicCover.titleWidth}
                min={10}
                onChange={(titleWidth) => updateCover({ titleWidth })}
              />
            </Stack>
          </FolderSection>

          <FolderSection title={t.folders.coverSubtitleStyle} summary={subtitleSummary}>
            <Stack gap="sm">
              <TextStyleControls
                label={t.folders.coverSubtitleStyle}
                style={design.classicCover.subtitle}
                min={8}
                max={24}
                onChange={(subtitle) => updateCover({ subtitle })}
                t={t}
              />
              <PositionSlider
                label={t.folders.subtitlePositionX}
                value={design.classicCover.subtitleX}
                onChange={(subtitleX) => updateCover({ subtitleX })}
              />
              <PositionSlider
                label={t.folders.subtitlePositionY}
                value={design.classicCover.subtitleY}
                onChange={(subtitleY) => updateCover({ subtitleY })}
              />
              <PositionSlider
                label={t.folders.subtitleWidth}
                value={design.classicCover.subtitleWidth}
                min={10}
                onChange={(subtitleWidth) => updateCover({ subtitleWidth })}
              />
            </Stack>
          </FolderSection>
        </>
      )}

      <FolderSection
        title={t.folders.pageBackground}
        summary={design.page.background.enabled ? design.page.background.color : ''}
      >
        <BackgroundControls
          label={t.folders.showPageBackground}
          background={design.page.background}
          image={draft.page_bg_image}
          onBackgroundChange={updatePageBackground}
          onImageChange={(page_bg_image) =>
            setDraft((current) => ({ ...current, page_bg_image }))
          }
          onError={onError}
          publicAssets={publicAssets}
          t={t}
        />
      </FolderSection>

      <FolderSection title={t.folders.blockTextStyles} summary={`${blockStyleOptions.length}`}>
        <Stack gap="sm">
          {blockStyleOptions.map(({ key, label, min, max }) => {
            const style = design.blockStyles[key] || DEFAULT_BLOCK_STYLES[key];
            return (
              <FolderSection
                key={key}
                title={label}
                summary={`${style.size}px · ${style.color || t.folders.textColor}`}
              >
                <TextStyleControls
                  label={label}
                  style={style}
                  min={min}
                  max={max}
                  onChange={(nextStyle) => updateBlockStyle(key, nextStyle)}
                  t={t}
                />
              </FolderSection>
            );
          })}
        </Stack>
      </FolderSection>
    </StepSections>
  );
}

function ScheduleStep({
  t,
  draft,
  setDraft,
  serviceTypeOptions,
  syncing,
  canSync,
  baseTime,
  setBaseTime,
  onSync,
}: {
  t: any;
  draft: FolderDraft;
  setDraft: React.Dispatch<React.SetStateAction<FolderDraft>>;
  serviceTypeOptions: { value: string; label: string }[];
  syncing: boolean;
  canSync: boolean;
  baseTime: string;
  setBaseTime: (time: string) => void;
  onSync: () => void;
}) {
  const updateProgramacao = (items: FolderCultoProgramacaoItem[]) =>
    setDraft((d) => ({ ...d, programacao: items }));
  const updateRows = (rows: DraftRow[]) => setDraft((d) => ({ ...d, rows }));

  const autoFillProgramacao = () => {
    const start = normalizeTime(baseTime) || '18:00';
    const offsets = [0, 15, 45, 55, 65, 110, 120];
    const labels = [
      t.folders.programInit,
      t.folders.programPraise,
      t.folders.programOffering,
      t.folders.programMissions,
      t.folders.programWord,
      t.folders.programBenediction,
      t.folders.programVisitors,
    ];
    updateProgramacao(offsets.map((off, i) => ({ time: addMinutes(start, off), label: labels[i] })));
  };

  return (
    <StepSections t={t}>
      <FolderSection
        title={t.folders.programacao}
        summary={String(draft.programacao.length)}
        defaultOpen
      >
        <Group justify="space-between" mb={6} wrap="nowrap">
          <Button
            size="xs"
            variant="subtle"
            leftSection={<IconPlus size={14} />}
            onClick={() => updateProgramacao([...draft.programacao, { time: '', label: '' }])}
          >
            {t.folders.addProgramacao}
          </Button>
        </Group>
        <Group align="flex-end" gap="xs" mb="sm" wrap="wrap">
          <TextInput
            label={t.folders.scheduleStart}
            w={140}
            placeholder="18:00"
            inputMode="numeric"
            maxLength={5}
            value={baseTime}
            onChange={(e) => setBaseTime(sanitizeTime(e.currentTarget.value))}
          />
          <Button
            variant="light"
            leftSection={<IconWand size={15} />}
            onClick={autoFillProgramacao}
          >
            {t.folders.autoFillProgram}
          </Button>
        </Group>
        {draft.programacao.length === 0 && (
          <Text size="xs" c="dimmed">{t.folders.addProgramacao}</Text>
        )}
        <Stack gap="xs">
          {draft.programacao.map((item, i) => (
            <FolderSection
              key={i}
              title={item.label || `${t.folders.programacao} ${i + 1}`}
              summary={item.time || undefined}
              defaultOpen={i === 0}
            >
              <Group align="flex-end" gap="xs" wrap="nowrap">
                <TextInput
                  label={t.folders.time}
                  w={100}
                  placeholder="19:00"
                  inputMode="numeric"
                  maxLength={5}
                  value={item.time ?? ''}
                  onChange={(e) => {
                    const next = [...draft.programacao];
                    next[i] = { ...next[i], time: sanitizeTime(e.currentTarget.value) };
                    updateProgramacao(next);
                  }}
                />
                <TextInput
                  label={t.folders.label}
                  flex={1}
                  value={item.label}
                  onChange={(e) => {
                    const next = [...draft.programacao];
                    next[i] = { ...next[i], label: e.currentTarget.value };
                    updateProgramacao(next);
                  }}
                />
                <IconButtonRemove
                  label={t.folders.remove}
                  onClick={() => updateProgramacao(draft.programacao.filter((_, idx) => idx !== i))}
                />
              </Group>
            </FolderSection>
          ))}
        </Stack>
      </FolderSection>

      <FolderSection title={t.folders.agenda} summary={String(draft.rows.length)}>
        <Group justify="space-between" mb={6} wrap="wrap">
          <Group gap={6}>
            <Button
              size="xs"
              variant="light"
              leftSection={<IconCalendarPlus size={14} />}
              loading={syncing}
              disabled={!canSync}
              onClick={onSync}
              title={canSync ? '' : t.folders.saveRequiredHint}
            >
              {t.folders.syncFromCalendar}
            </Button>
            <Button
              size="xs"
              variant="subtle"
              leftSection={<IconPlus size={14} />}
              onClick={() =>
                updateRows([
                  ...draft.rows,
                  {
                    service_type: 'CELEBRACAO',
                    date: new Date().toISOString().slice(0, 10),
                    start_time: '',
                    end_time: '',
                    title: '',
                    preacher: '',
                  },
                ])
              }
            >
              {t.folders.addRow}
            </Button>
          </Group>
        </Group>
        {draft.rows.length === 0 && (
          <Text size="xs" c="dimmed">{canSync ? t.folders.syncFromCalendar : t.folders.addRow}</Text>
        )}
        <Stack gap="xs">
        {draft.rows.map((row, i) => (
          <FolderSection
            key={row.id ?? i}
            title={row.title || `${t.folders.agenda} ${i + 1}`}
            summary={`${row.date || '—'} · ${row.start_time || '—'}`}
            defaultOpen={i === 0}
          >
            <Grid gap="xs">
              <Grid.Col span={{ base: 6, sm: 4, md: 3 }}>
                <DateInput
                  label={t.folders.date}
                  valueFormat="DD/MM/YYYY"
                  value={row.date || null}
                  onChange={(v) => {
                    const next = [...draft.rows];
                    next[i] = { ...next[i], date: v ?? '' };
                    updateRows(next);
                  }}
                />
              </Grid.Col>
              <Grid.Col span={{ base: 6, sm: 8, md: 4 }}>
                <Select
                  label={t.folders.serviceType}
                  data={serviceTypeOptions}
                  value={row.service_type}
                  onChange={(v) => {
                    const next = [...draft.rows];
                    next[i] = { ...next[i], service_type: (v as FolderCultoServiceType) || 'OUTRO' };
                    updateRows(next);
                  }}
                />
              </Grid.Col>
              <Grid.Col span={{ base: 6, sm: 4, md: 2 }}>
                <TextInput
                  label={t.folders.startTime}
                  placeholder="19:00"
                  inputMode="numeric"
                  maxLength={5}
                  value={row.start_time}
                  onChange={(e) => {
                    const next = [...draft.rows];
                    next[i] = { ...next[i], start_time: sanitizeTime(e.currentTarget.value) };
                    updateRows(next);
                  }}
                />
              </Grid.Col>
              <Grid.Col span={{ base: 6, sm: 4, md: 2 }}>
                <TextInput
                  label={t.folders.endTime}
                  placeholder="21:00"
                  inputMode="numeric"
                  maxLength={5}
                  value={row.end_time}
                  onChange={(e) => {
                    const next = [...draft.rows];
                    next[i] = { ...next[i], end_time: sanitizeTime(e.currentTarget.value) };
                    updateRows(next);
                  }}
                />
              </Grid.Col>
              <Grid.Col span={{ base: 12, sm: 4, md: 1 }}>
                <Group justify="flex-end" align="flex-end" h="100%">
                  <IconButtonRemove
                    label={t.folders.remove}
                    onClick={() => updateRows(draft.rows.filter((_, idx) => idx !== i))}
                  />
                </Group>
              </Grid.Col>
              <Grid.Col span={{ base: 12, sm: 6, md: 6 }}>
                <TextInput
                  label={t.folders.titleLabel}
                  value={row.title}
                  onChange={(e) => {
                    const next = [...draft.rows];
                    next[i] = { ...next[i], title: e.currentTarget.value };
                    updateRows(next);
                  }}
                />
              </Grid.Col>
              <Grid.Col span={{ base: 12, sm: 6, md: 6 }}>
                <TextInput
                  label={t.folders.preacher}
                  value={row.preacher}
                  onChange={(e) => {
                    const next = [...draft.rows];
                    next[i] = { ...next[i], preacher: e.currentTarget.value };
                    updateRows(next);
                  }}
                />
              </Grid.Col>
            </Grid>
          </FolderSection>
        ))}
        </Stack>
      </FolderSection>
    </StepSections>
  );
}

function LayoutStep({
  t,
  draft,
  setDraft,
  overflow,
}: {
  t: any;
  draft: FolderDraft;
  setDraft: React.Dispatch<React.SetStateAction<FolderDraft>>;
  overflow: boolean;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const blockLabels: Record<FolderBlockKey, string> = {
    programacao: t.folders.blockProgramacao,
    agenda: t.folders.blockAgenda,
    avisos: t.folders.blockAvisos,
    aniversariantes: t.folders.blockAniversariantes,
    contatos: t.folders.blockContatos,
    dizimos: t.folders.blockDizimos,
    links: t.folders.blockLinks,
    social: t.folders.blockSocial,
    oracao: t.folders.blockOracao,
    ficha_visitante: t.folders.blockFicha,
    cadastro: t.folders.blockCadastro,
    anotacoes: t.folders.blockAnotacoes,
  };

  const blockIcons: Record<FolderBlockKey, React.ReactNode> = {
    programacao: <IconList size={18} />,
    agenda: <IconCalendarEvent size={18} />,
    avisos: <IconBell size={18} />,
    aniversariantes: <IconCake size={18} />,
    contatos: <IconAddressBook size={18} />,
    dizimos: <IconCash size={18} />,
    links: <IconLink size={18} />,
    social: <IconShare size={18} />,
    oracao: <IconHeart size={18} />,
    ficha_visitante: <IconUser size={18} />,
    cadastro: <IconUserPlus size={18} />,
    anotacoes: <IconNotes size={18} />,
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = draft.block_order.indexOf(active.id as FolderBlockKey);
    const to = draft.block_order.indexOf(over.id as FolderBlockKey);
    if (from < 0 || to < 0) return;
    setDraft((d) => ({
      ...d,
      block_order: arrayMove(d.block_order, from, to),
    }));
  };

  const toggleBlock = (key: FolderBlockKey, value: boolean) =>
    setDraft((d) => ({ ...d, blocks: { ...d.blocks, [key]: value } }));

  const enabledCount = draft.block_order.filter((key) => draft.blocks[key]).length;

  return (
    <StepSections t={t}>
      <FolderSection
        title={t.folders.blocksSection}
        summary={`${enabledCount}/${draft.block_order.length}`}
        defaultOpen
      >
        <Stack gap="md">
          <Text size="xs" c="dimmed">{t.folders.layoutHint}</Text>
          {overflow && (
            <Alert
              color="red"
              variant="light"
              icon={<IconBell size={16} />}
              title={t.folders.layoutOverflowTitle}
            >
              {t.folders.layoutOverflow}
            </Alert>
          )}
          <Paper withBorder p="xs" radius="md" bg="var(--mantine-color-body)">
            <Text size="xs" fw={600}>{t.folders.anchoredInfo}</Text>
          </Paper>
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={onDragEnd}
          >
            <SortableContext items={draft.block_order} strategy={verticalListSortingStrategy}>
              {draft.block_order.map((key) => (
                <SortableBlockRow
                  key={key}
                  id={key}
                  label={blockLabels[key]}
                  icon={blockIcons[key]}
                  checked={draft.blocks[key]}
                  onToggle={(v) => toggleBlock(key, v)}
                />
              ))}
            </SortableContext>
          </DndContext>
        </Stack>
      </FolderSection>
    </StepSections>
  );
}

function FinalizeStep({
  t,
  draft,
  setDraft,
  socialOptions,
  fetchingBirthdays,
  canFetchBirthdays,
  onFetchBirthdays,
}: {
  t: any;
  draft: FolderDraft;
  setDraft: React.Dispatch<React.SetStateAction<FolderDraft>>;
  socialOptions: { type: string; title: string }[];
  fetchingBirthdays: boolean;
  canFetchBirthdays: boolean;
  onFetchBirthdays: () => void;
}) {
  const updateAnuncios = (items: FolderCultoAnuncioItem[]) => setDraft((d) => ({ ...d, anuncios: items }));
  const updateAniver = (items: FolderCultoAniversarianteItem[]) => setDraft((d) => ({ ...d, aniversariantes: items }));
  const updateQr = (key: keyof FolderCultoQr, patch: Partial<FolderCultoQr[keyof FolderCultoQr]>) =>
    setDraft((d) => ({ ...d, qr: { ...d.qr, [key]: { ...d.qr[key], ...patch } } }));
  const updateSocial = (type: string, value: boolean) =>
    setDraft((d) => ({ ...d, social: { ...d.social, [type]: value } }));

  const qrLabels: Record<keyof FolderCultoQr, string> = {
    visita: t.folders.qrVisita,
    oracao: t.folders.qrOracao,
    agenda: t.folders.qrAgenda,
    cadastro: t.folders.qrCadastro,
  };

  return (
    <StepSections t={t}>
      <FolderSection
        title={t.folders.anuncios}
        summary={String(draft.anuncios.length)}
        defaultOpen
      >
        <Stack gap="sm">
          <Group justify="flex-end">
            <Button
              size="xs"
              variant="subtle"
              leftSection={<IconPlus size={14} />}
              onClick={() =>
                updateAnuncios([...draft.anuncios, { title: '', text: '', highlight: false }])
              }
            >
              {t.folders.addAnuncio}
            </Button>
          </Group>
          {draft.anuncios.map((a, i) => (
            <FolderSection
              key={`anuncio-${i}`}
              title={a.title || `${t.folders.anuncios} ${i + 1}`}
              summary={a.highlight ? t.folders.highlight : undefined}
              defaultOpen={i === 0}
            >
              <Stack gap="xs">
                <Group gap="xs" align="flex-end" wrap="wrap">
                  <TextInput
                    label={t.folders.anuncioTitle}
                    flex={1}
                    value={a.title}
                    onChange={(e) => {
                      const next = [...draft.anuncios];
                      next[i] = { ...next[i], title: e.currentTarget.value };
                      updateAnuncios(next);
                    }}
                  />
                  <Switch
                    label={t.folders.highlight}
                    checked={Boolean(a.highlight)}
                    onChange={(e) => {
                      const next = [...draft.anuncios];
                      next[i] = { ...next[i], highlight: e.currentTarget.checked };
                      updateAnuncios(next);
                    }}
                  />
                  <IconButtonRemove
                    label={t.folders.remove}
                    onClick={() =>
                      updateAnuncios(draft.anuncios.filter((_, idx) => idx !== i))
                    }
                  />
                </Group>
                <Text size="xs" fw={500}>{t.folders.anuncioText}</Text>
                <RichText
                  value={a.text}
                  showFontControls
                  minHeight={140}
                  onChange={(text) => {
                    const next = [...draft.anuncios];
                    next[i] = { ...next[i], text };
                    updateAnuncios(next);
                  }}
                />
              </Stack>
            </FolderSection>
          ))}
        </Stack>
      </FolderSection>

      <FolderSection
        title={t.folders.aniversariantes}
        summary={String(draft.aniversariantes.length)}
      >
        <Stack gap="sm">
          <Group justify="flex-end" gap={6} wrap="wrap">
            <Button
              size="xs"
              variant="light"
              leftSection={<IconCake size={14} />}
              loading={fetchingBirthdays}
              disabled={!canFetchBirthdays}
              onClick={onFetchBirthdays}
              title={canFetchBirthdays ? '' : t.folders.saveRequiredHint}
            >
              {t.folders.fetchBirthdays}
            </Button>
            <Button
              size="xs"
              variant="subtle"
              leftSection={<IconPlus size={14} />}
              onClick={() =>
                updateAniver([...draft.aniversariantes, { name: '', day: 1, month: 1, age: null }])
              }
            >
              {t.folders.addAniversariante}
            </Button>
          </Group>
          {draft.aniversariantes.map((b, i) => (
            <FolderSection
              key={`birthday-${i}`}
              title={b.name || `${t.folders.aniversariantes} ${i + 1}`}
              summary={`${b.day}/${b.month}`}
              defaultOpen={i === 0}
            >
              <Group align="flex-end" gap="xs" wrap="wrap">
                <TextInput
                  label={t.folders.label}
                  flex={1}
                  value={b.name}
                  onChange={(e) => {
                    const next = [...draft.aniversariantes];
                    next[i] = { ...next[i], name: e.currentTarget.value };
                    updateAniver(next);
                  }}
                />
                <NumberField
                  label={t.folders.birthDay}
                  w={70}
                  value={String(b.day)}
                  max={31}
                  onChange={(v) => {
                    const next = [...draft.aniversariantes];
                    next[i] = { ...next[i], day: v };
                    updateAniver(next);
                  }}
                />
                <NumberField
                  label={t.folders.month}
                  w={70}
                  value={String(b.month)}
                  max={12}
                  onChange={(v) => {
                    const next = [...draft.aniversariantes];
                    next[i] = { ...next[i], month: v };
                    updateAniver(next);
                  }}
                />
                <NumberField
                  label={t.folders.age}
                  w={80}
                  value={b.age ? String(b.age) : ''}
                  max={150}
                  onChange={(v) => {
                    const next = [...draft.aniversariantes];
                    next[i] = { ...next[i], age: v || null };
                    updateAniver(next);
                  }}
                />
                <IconButtonRemove
                  label={t.folders.remove}
                  onClick={() =>
                    updateAniver(draft.aniversariantes.filter((_, idx) => idx !== i))
                  }
                />
              </Group>
            </FolderSection>
          ))}
        </Stack>
      </FolderSection>

      <FolderSection
        title={t.folders.qrSection}
        summary={`${Object.values(draft.qr).filter((entry) => entry.enabled).length}/${QR_KEYS.length}`}
      >
        <Stack gap="xs">
          <Text size="xs" c="dimmed">{t.folders.qrHint}</Text>
          {QR_KEYS.map((key) => (
            <Group key={key} align="flex-end" gap="xs" wrap="wrap">
              <Switch
                label={qrLabels[key]}
                checked={draft.qr[key].enabled}
                onChange={(e) => updateQr(key, { enabled: e.currentTarget.checked })}
              />
              <TextInput
                label={t.folders.qrUrl}
                style={{ flex: '1 1 220px' }}
                placeholder="https://..."
                value={draft.qr[key].url}
                disabled={!draft.qr[key].enabled}
                onChange={(e) => updateQr(key, { url: e.currentTarget.value })}
              />
            </Group>
          ))}
        </Stack>
      </FolderSection>

      <FolderSection
        title={t.folders.socialSection}
        summary={`${Object.values(draft.social).filter(Boolean).length}/${socialOptions.length}`}
      >
        <Stack gap="xs">
          <Text size="xs" c="dimmed">{t.folders.socialHint}</Text>
          {socialOptions.length === 0 ? (
            <Text size="xs" c="dimmed">{t.folders.socialEmpty}</Text>
          ) : (
            socialOptions.map((opt) => (
              <Switch
                key={opt.type}
                label={opt.title || opt.type}
                checked={draft.social[opt.type] !== false}
                onChange={(e) => updateSocial(opt.type, e.currentTarget.checked)}
              />
            ))
          )}
        </Stack>
      </FolderSection>
    </StepSections>
  );
}

function NumberField({
  label,
  w,
  value,
  max,
  onChange,
}: {
  label: string;
  w: number;
  value: string;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <TextInput
      label={label}
      w={w}
      value={value}
      inputMode="numeric"
      onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
        const onlyDigits = e.currentTarget.value.replace(/\D/g, '').slice(0, 3);
        const num = Number(onlyDigits);
        onChange(onlyDigits === '' ? 0 : Math.min(num, max));
      }}
      placeholder="—"
    />
  );
}

function IconButtonRemove({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <ActionIcon color="red" variant="subtle" size="lg" mb={2} aria-label={label} onClick={onClick}>
      <IconTrash size={16} />
    </ActionIcon>
  );
}

async function imageAsDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecione um arquivo de imagem.');
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Não foi possível ler a imagem.'));
    };
    reader.onerror = () => reject(reader.error || new Error('Não foi possível ler a imagem.'));
    reader.readAsDataURL(file);
  });
}

function ImageUploadField({
  label,
  value,
  onChange,
  onError,
  publicAssets = [],
  t,
}: {
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
  onError: (error: unknown) => void;
  publicAssets?: PublicMediaEntry[];
  t: any;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  return (
    <Stack gap={6}>
      <Group align="flex-end" wrap="nowrap">
        <FileInput
          flex={1}
          label={label}
          placeholder={t.folders.backgroundImage}
          accept="image/*"
          value={file}
          onChange={(selected) => {
            setFile(selected);
            if (!selected) return;
            void imageAsDataUrl(selected)
              .then(onChange)
              .catch((error: unknown) => {
                setFile(null);
                onError(error);
              });
          }}
        />
        <Button variant="light" mb={1} onClick={() => setPickerOpen(true)}>
          {t.media.chooseLibrary}
        </Button>
        {value && (
          <Button
            variant="light"
            color="red"
            mb={1}
            onClick={() => {
              setFile(null);
              onChange(null);
            }}
          >
            {t.folders.removeImage}
          </Button>
        )}
      </Group>
      <MediaPickerModal
        opened={pickerOpen}
        onClose={() => setPickerOpen(false)}
        publicAssets={publicAssets}
        onSelect={(item) => {
          setFile(null);
          onChange(item.url);
        }}
      />
    </Stack>
  );
}

function TextStyleControls({
  label,
  style,
  min,
  max,
  onChange,
  t,
}: {
  label: string;
  style: FolderTextStyle;
  min: number;
  max: number;
  onChange: (style: FolderTextStyle) => void;
  t: any;
}) {
  const fontValue = style.font || 'default';
  return (
    <Paper withBorder p="sm" radius="md">
      <Text size="sm" fw={600} mb="xs">{label}</Text>
      <Group grow align="flex-start">
        <Select
          label={t.folders.fontFamily}
          value={fontValue}
          allowDeselect={false}
          data={FONT_OPTIONS.map(({ value, labelKey }) => ({
            value: value || 'default',
            label: t.folders[labelKey],
          }))}
          onChange={(value) =>
            onChange({ ...style, font: (value === 'default' ? '' : value) as FolderFontKey })
          }
        />
        <ColorInput
          label={t.folders.textColor}
          value={style.color || '#111827'}
          onChange={(color) => onChange({ ...style, color })}
        />
      </Group>
      <Text size="xs" c="dimmed" mt="sm" mb={4}>
        {t.folders.textSize}: {style.size ?? min}px
      </Text>
      <Slider
        min={min}
        max={max}
        step={0.5}
        value={style.size ?? min}
        onChange={(size) => onChange({ ...style, size })}
        label={(size) => `${size}px`}
      />
    </Paper>
  );
}

function BackgroundControls({
  label,
  background,
  image,
  onBackgroundChange,
  onImageChange,
  onError,
  publicAssets = [],
  t,
}: {
  label: string;
  background: ReturnType<typeof normalizeDesign>['page']['background'];
  image: string | null;
  onBackgroundChange: (background: NonNullable<ReturnType<typeof normalizeDesign>['page']['background']>) => void;
  onImageChange: (image: string | null) => void;
  onError: (error: unknown) => void;
  publicAssets?: PublicMediaEntry[];
  t: any;
}) {
  return (
    <Paper withBorder p="sm" radius="md">
      <Switch
        label={label}
        checked={background.enabled}
        onChange={(event) =>
          onBackgroundChange({ ...background, enabled: event.currentTarget.checked })
        }
      />
      {background.enabled && (
        <Stack gap="sm" mt="sm">
          <ColorInput
            label={t.folders.backgroundColor}
            value={background.color || '#ffffff'}
            onChange={(color) => onBackgroundChange({ ...background, color })}
          />
            <ImageUploadField
              label={t.folders.backgroundImage}
              value={image}
              onChange={onImageChange}
              onError={onError}
              publicAssets={publicAssets}
              t={t}
            />
          <Switch
            label={t.folders.grayscale}
            checked={background.grayscale}
            onChange={(event) =>
              onBackgroundChange({ ...background, grayscale: event.currentTarget.checked })
            }
          />
          <Box>
            <Text size="xs" c="dimmed" mb={4}>
              {t.folders.transparency}: {background.transparency}%
            </Text>
            <Slider
              min={0}
              max={100}
              value={background.transparency}
              onChange={(transparency) => onBackgroundChange({ ...background, transparency })}
              label={(value) => `${value}%`}
            />
          </Box>
        </Stack>
      )}
    </Paper>
  );
}

function formatPeriod(start: string, end: string): string {
  const [sY, sM, sD] = start.split('-').map(Number);
  const [eY, eM, eD] = end.split('-').map(Number);
  if (!sY) return '';
  return `${String(sD).padStart(2, '0')}/${String(sM).padStart(2, '0')}/${sY} — ${String(eD).padStart(2, '0')}/${String(eM).padStart(2, '0')}/${eY}`;
}

function rowToDraft(row: FolderCultoRow): DraftRow {
  return {
    id: row.id,
    service_type: row.service_type,
    date: row.date,
    start_time: row.start_time ? row.start_time.slice(0, 5) : '',
    end_time: row.end_time ? row.end_time.slice(0, 5) : '',
    title: row.title,
    preacher: row.preacher,
  };
}

function rowToPreview(rows: DraftRow[]): FolderCultoRow[] {
  return rows.map(
    (r, i): FolderCultoRow => ({
      id: r.id ?? -i,
      service_type: r.service_type,
      service_type_display: r.title || r.service_type,
      date: r.date,
      start_time: r.start_time || null,
      end_time: r.end_time || null,
      title: r.title,
      preacher: r.preacher,
      sort_order: i,
    })
  );
}