import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Card,
  Center,
  Group,
  Loader,
  Menu,
  Pagination,
  Paper,
  SegmentedControl,
  Select,
  SimpleGrid,
  Stack,
  Text,
  Tooltip,
} from '@mantine/core';
import { Carousel } from '@mantine/carousel';
import { MonthPickerInput } from '@mantine/dates';
import Autoplay from 'embla-carousel-autoplay';
import { useInViewport, useReducedMotion } from '@mantine/hooks';
import {
  IconBrandWhatsapp,
  IconDotsVertical,
  IconEdit,
  IconFileText,
  IconLayoutGrid,
  IconList,
  IconLock,
  IconMusic,
  IconPencil,
  IconPlayerPlay,
  IconPlayerPlayFilled,
  IconPlus,
  IconTable,
  IconTrash,
} from '@tabler/icons-react';
import PageHeader from '../components/PageHeader';
import EmptyState from '../components/EmptyState';
import TruncatedText from '../components/TruncatedText';
import AuthGuard from '../components/AuthGuard';
import Layout from '../components/Layout';
import FilterDrawer from '../components/FilterDrawer';
import MobileListToolbar from '../components/MobileListToolbar';
import SetlistsModal from '../components/SetlistsModal';
import SetlistShareModal from '../components/SetlistShareModal';
import {
  SkeletonMediaRow,
  SkeletonSongGallery,
  SkeletonTableCells,
} from '../components/LoadingSkeleton';
import { ListTable } from '../components/lists';
import { useLanguage } from '../i18n';
import type { SupportedLocale } from '../i18n';
import { useFeedback } from '../hooks/useFeedback';
import { useAuth, useRoleHelpers } from '../contexts/AuthContext';
import { musicApi } from '../api/music';
import { formatMusicalKey, toUpperCamelWords } from '../utils/format';
import galleryStyles from '../styles/setlistGallery.module.css';
import { useIsCompactList } from '../hooks/useListBreakpoint';
import type { Band, BandSetlist, BandSetlistItem } from '../types';
import type { VisibilityFilter } from '../api/music';

type SetlistViewMode = 'gallery' | 'list' | 'table';

const PAGE_SIZE = 10;
const VIEW_MODE_STORAGE_KEY = 'gestao_idb_setlists_view_mode';

const VISIBILITY_OPTIONS = [
  { value: 'all', translationKey: 'visibilityAll' },
  { value: 'public', translationKey: 'visibilityPublic' },
  { value: 'private', translationKey: 'visibilityPrivate' },
] as const;

/** Selo de setlist privado, reaproveitado nas trÃªs visualizaÃ§Ãµes. */
function SetlistPrivateBadge({ size = 'xs' }: { size?: 'xs' | 'sm' }) {
  const { t } = useLanguage();
  return (
    <Tooltip label={t.music.privateSetlistBadgeTip}>
      <Badge
        color="gray"
        variant="light"
        size={size}
        leftSection={<IconLock size={12} />}
        data-testid="setlist-visibility-badge"
      >
        {t.music.privateBadge}
      </Badge>
    </Tooltip>
  );
}

function monthKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function isSetlistViewMode(value: string | null): value is SetlistViewMode {
  return value === 'gallery' || value === 'list' || value === 'table';
}

function formatDateLabel(iso: string, locale: SupportedLocale): string {
  const [year, month, day] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, month - 1, day));
}

function sortedItems(setlist: BandSetlist): BandSetlistItem[] {
  return [...setlist.items].sort((a, b) => a.order - b.order);
}

function songThumbnail(item: BandSetlistItem): string | null {
  if (item.song_thumbnail_url) return item.song_thumbnail_url;
  if (item.song_youtube_id) {
    return `https://i.ytimg.com/vi/${item.song_youtube_id}/hqdefault.jpg`;
  }
  return null;
}

function PlaySetlistButton({ setlist }: { setlist: BandSetlist }) {
  const { t } = useLanguage();
  const router = useRouter();
  const hasSongs = setlist.items.length > 0;
  const tooltip = hasSongs ? t.music.setlistPlay : t.music.setlistPlayEmptyTip;
  return (
    <Tooltip label={tooltip}>
      <span>
        <Button
          size="xs"
          variant="filled"
          color={hasSongs ? 'blue' : 'gray'}
          disabled={!hasSongs}
          onClick={() => void router.push(`/setlists/${setlist.id}/play`)}
        >
          <IconPlayerPlayFilled size={16} />
        </Button>
      </span>
    </Tooltip>
  );
}

function SetlistActions({
  setlist,
  canEdit,
  canDelete,
  onEdit,
  onShare,
  onDelete,
}: {
  setlist: BandSetlist;
  canEdit: boolean;
  canDelete: boolean;
  onEdit: (s: BandSetlist) => void;
  onShare: (s: BandSetlist) => void;
  onDelete: (s: BandSetlist) => void;
}) {
  const { t } = useLanguage();
  return (
    <Group gap={2} wrap="nowrap">
      <Tooltip label={t.music.setlistShare}>
        <ActionIcon
          variant="subtle"
          color="green"
          size="sm"
          aria-label={t.music.setlistShare}
          onClick={() => onShare(setlist)}
        >
          <IconBrandWhatsapp size={14} />
        </ActionIcon>
      </Tooltip>
      {canEdit ? (
        <Tooltip label={t.music.editSetlist}>
          <ActionIcon
            variant="subtle"
            color="gray"
            size="sm"
            aria-label={t.music.editSetlist}
            onClick={() => onEdit(setlist)}
          >
            <IconPencil size={14} />
          </ActionIcon>
        </Tooltip>
      ) : null}
      {canDelete ? (
        <Tooltip label={t.common.delete}>
          <ActionIcon
            variant="subtle"
            color="red"
            size="sm"
            aria-label={t.common.delete}
            onClick={() => onDelete(setlist)}
          >
            <IconTrash size={14} />
          </ActionIcon>
        </Tooltip>
      ) : null}
    </Group>
  );
}

function SetlistSlideMedia({
  item,
  priority,
  showTitle = true,
}: {
  item: BandSetlistItem;
  priority: boolean;
  showTitle?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const thumbnail = songThumbnail(item);

  if (!thumbnail || failed) {
    return (
      <Center
        h="100%"
        px="md"
        style={{
          background: 'linear-gradient(135deg, var(--mantine-color-blue-6), var(--mantine-color-indigo-5))',
        }}
      >
        <Stack gap={4} align="center">
          <IconMusic size={30} color="white" />
          <Text c="white" size="sm" fw={600} ta="center" lineClamp={2}>
            {item.song_title}
          </Text>
        </Stack>
      </Center>
    );
  }

  return (
    <Box h="100%" style={{ position: 'relative', overflow: 'hidden' }}>
      <Box
        component="img"
        src={thumbnail}
        alt={item.song_title}
        loading={priority ? 'eager' : 'lazy'}
        onError={() => setFailed(true)}
        h="100%"
        w="100%"
        style={{ objectFit: 'cover', display: 'block' }}
      />
      {showTitle ? (
        <Box
          pos="absolute"
          inset={0}
          p="xs"
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            background: 'linear-gradient(transparent 55%, rgba(0, 0, 0, 0.72))',
            pointerEvents: 'none',
          }}
        >
          <Text c="white" size="xs" fw={600} lineClamp={1}>
            {item.song_artist || item.song_title}
          </Text>
        </Box>
      ) : null}
    </Box>
  );
}

function SetlistEmptyMedia({ height }: { height: number | string }) {
  const { t } = useLanguage();
  return (
    <Center
      h={height}
      style={{
        background: 'light-dark(var(--mantine-color-gray-1), var(--mantine-color-dark-6))',
      }}
    >
      <Stack gap={4} align="center">
        <IconMusic size={26} color="var(--mantine-color-dimmed)" />
        <Text c="dimmed" size="xs">{t.music.setlistEmpty}</Text>
      </Stack>
    </Center>
  );
}

function SetlistCarousel({ setlist, height }: { setlist: BandSetlist; height: number }) {
  const autoplay = useRef(
    Autoplay({
      delay: 3500 + (setlist.id % 4) * 300,
      stopOnMouseEnter: true,
      stopOnFocusIn: true,
    })
  );
  const items = sortedItems(setlist);

  if (items.length === 0) {
    return <SetlistEmptyMedia height={height} />;
  }

  return (
    <Box h={height} style={{ overflow: 'hidden' }}>
      <Carousel
        height="100%"
        slideSize="100%"
        emblaOptions={{ align: 'start', loop: items.length > 1 }}
        plugins={items.length > 1 ? [autoplay.current] : []}
        withControls={false}
        withIndicators={items.length > 1}
        aria-label={setlist.description}
      >
        {items.map((item, index) => (
          <Carousel.Slide key={item.id} h="100%">
            <SetlistSlideMedia item={item} priority={index === 0} />
          </Carousel.Slide>
        ))}
      </Carousel>
    </Box>
  );
}

type AutoplayApi = ReturnType<typeof Autoplay>;

/** Capa da galeria: carrossel em tela cheia, com o autoplay controlado pelo card
 *  (ele Ã© quem sabe se a capa estÃ¡ visÃ­vel na rolagem e se o ponteiro estÃ¡
 *  sobre ela). Os indicadores sÃ£o decorativos — o card abre o setlist inteiro
 *  no modo culto, entÃ£o nÃ£o fazem sentido como destino de teclado. */
function SetlistGalleryCover({
  setlist,
  plugins,
}: {
  setlist: BandSetlist;
  plugins: AutoplayApi[];
}) {
  const items = sortedItems(setlist);

  if (items.length === 0) {
    return <SetlistEmptyMedia height="100%" />;
  }

  return (
    <div className={galleryStyles.cover}>
      <Carousel
        height="100%"
        slideSize="100%"
        emblaOptions={{ align: 'start', loop: items.length > 1 }}
        plugins={plugins}
        withControls={false}
        withIndicators={items.length > 1}
        aria-label={setlist.description}
        styles={{
          indicators: { bottom: 6, gap: 3 },
          indicator: { width: 14, height: 3, boxShadow: '0 0 0 1px rgba(0, 0, 0, 0.3)' },
        }}
        getIndicatorProps={() => ({ tabIndex: -1, 'aria-hidden': true })}
      >
        {items.map((item, index) => (
          <Carousel.Slide key={item.id} h="100%">
            <SetlistSlideMedia item={item} priority={index === 0} showTitle={false} />
          </Carousel.Slide>
        ))}
      </Carousel>
    </div>
  );
}

function formatCompactDateLabel(iso: string, locale: SupportedLocale): string {
  const [year, month, day] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  }).format(new Date(year, month - 1, day));
}

function SetlistGalleryCard({
  setlist,
  onEdit,
  onShare,
  onDelete,
}: {
  setlist: BandSetlist;
  onEdit: (s: BandSetlist) => void;
  onShare: (s: BandSetlist) => void;
  onDelete: (s: BandSetlist) => void;
}) {
  const { t, locale } = useLanguage();
  const fb = useFeedback();
  const router = useRouter();
  const items = sortedItems(setlist);
  const hasSongs = items.length > 0;
  const canEdit = !!setlist.can_edit;
  const canDelete = !!(setlist.can_delete ?? setlist.can_edit);

  const [exporting, setExporting] = useState(false);

  /* O autoplay Ã© dirigido aqui, e nÃ£o pelo plugin, porque duas condiÃ§Ãµes
   * externas ao carousel o afetam: a capa sÃ³ deve animar quando estÃ¡ visÃ­vel
   * na rolagem (senÃ£o sÃ£o N timers ociosos), e precisa parar enquanto o ponteiro
   * estÃ¡ sobre o card — o cluster de aÃ§Ãµes Ã© irmÃ£o da capa, entÃ£o o
   * stopOnMouseEnter do Embla nÃ£o dispara quando o usuÃ¡rio mira nos botÃµes. */
  const autoplay = useRef<AutoplayApi>(
    Autoplay({
      delay: 3500 + (setlist.id % 4) * 300,
      stopOnFocusIn: true,
    })
  );
  const { ref: coverRef, inViewport: coverVisible } = useInViewport();
  const [coverHovered, setCoverHovered] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (coverVisible && !coverHovered && !prefersReducedMotion) {
      autoplay.current.play();
    } else {
      autoplay.current.stop();
    }
  }, [coverVisible, coverHovered, prefersReducedMotion]);

  const copyLyricsForProjection = async () => {
    if (!hasSongs || exporting) return;
    setExporting(true);
    try {
      const songs = await Promise.all(items.map((item) => musicApi.song(item.song)));
      const text = songs
        .map((song, index) => {
          const head = `${index + 1}. ${items[index].song_title}`;
          const key = items[index].custom_key || song.church_key;
          const headWithKey = key ? `${head} (${formatMusicalKey(key)})` : head;
          const artist = song.artist ? ` - ${song.artist}` : '';
          return `${headWithKey}${artist}\n\n${(song.lyrics ?? '').trim()}`;
        })
        .filter((block) => block.trim().length > 0)
        .join('\n\n----------------------------\n\n');

      if (!text) throw new Error('sem letras');
      await navigator.clipboard.writeText(text);
      fb.success(t.music.projectionCopied);
    } catch {
      fb.error(t.music.copyFailed);
    } finally {
      setExporting(false);
    }
  };

  const title = toUpperCamelWords(setlist.description || '');

  return (
    <Card
      withBorder
      radius="md"
      padding={0}
      className={`${galleryStyles.card} ${hasSongs ? galleryStyles.cardInteractive : ''}`}
      onClick={hasSongs ? () => void router.push(`/setlists/${setlist.id}/play`) : undefined}
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        overflow: 'hidden',
        cursor: hasSongs ? 'pointer' : 'default',
      }}
    >
      <div
        className={galleryStyles.mediaWrap}
        ref={coverRef}
        onPointerEnter={() => setCoverHovered(true)}
        onPointerLeave={() => setCoverHovered(false)}
      >
        <div
          className={galleryStyles.media}
          role="button"
          tabIndex={hasSongs ? 0 : -1}
          aria-disabled={!hasSongs}
          aria-label={hasSongs ? t.music.setlistPlay : t.music.setlistPlayEmptyTip}
          onClick={(event) => {
            event.stopPropagation();
            if (hasSongs) void router.push(`/setlists/${setlist.id}/play`);
          }}
          onKeyDown={(event) => {
            if (!hasSongs) return;
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              void router.push(`/setlists/${setlist.id}/play`);
            }
          }}
        >
          <SetlistGalleryCover
            setlist={setlist}
            plugins={hasSongs && items.length > 1 ? [autoplay.current] : []}
          />

          {setlist.theme ? (
            <span className={galleryStyles.badgeTop}>{setlist.theme}</span>
          ) : null}
          {setlist.is_private ? (
            <span
              className={galleryStyles.badgeTop}
              style={{ left: 'auto', right: 8 }}
              title={t.music.privateSetlistBadgeTip}
            >
              <IconLock size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
              {t.music.privateBadge}
            </span>
          ) : null}
          <span className={galleryStyles.badgeCount}>
            {items.length} {t.music.songCountLabel}
          </span>
          <span className={galleryStyles.badgeDate}>
            {formatCompactDateLabel(setlist.date, locale)}
          </span>

          {hasSongs ? (
            <span className={galleryStyles.overlay} aria-hidden="true">
              <span className={galleryStyles.playButton}>
                <IconPlayerPlayFilled size={18} />
                <span className={galleryStyles.playLabel}>{t.music.setlistPlay}</span>
              </span>
            </span>
          ) : null}
        </div>

        <div className={galleryStyles.actions}>
          <Tooltip label={t.music.setlistShare} position="left" withArrow>
            <button
              type="button"
              className={galleryStyles.actionButton}
              aria-label={t.music.setlistShare}
              onClick={(event) => {
                event.stopPropagation();
                onShare(setlist);
              }}
            >
              <IconBrandWhatsapp size={17} />
            </button>
          </Tooltip>

          <Tooltip label={t.music.copyProjection} position="left" withArrow>
            <button
              type="button"
              className={galleryStyles.actionButton}
              aria-label={t.music.copyProjection}
              disabled={!hasSongs || exporting}
              onClick={(event) => {
                event.stopPropagation();
                void copyLyricsForProjection();
              }}
            >
              {exporting ? <Loader size={14} color="white" /> : <IconFileText size={17} />}
            </button>
          </Tooltip>

          {canEdit ? (
            <Tooltip label={t.music.setlistEdit} position="left" withArrow>
              <button
                type="button"
                className={galleryStyles.actionButton}
                aria-label={t.music.setlistEdit}
                onClick={(event) => {
                  event.stopPropagation();
                  onEdit(setlist);
                }}
              >
                <IconPencil size={17} />
              </button>
            </Tooltip>
          ) : null}

          {canDelete ? (
            <Tooltip label={t.common.delete} position="left" withArrow>
              <Box onClick={(event: React.MouseEvent<HTMLDivElement>) => event.stopPropagation()}>
                <Menu shadow="md" position="left">
                  <Menu.Target>
                    <button type="button" className={galleryStyles.actionButton} aria-label={t.common.delete}>
                      <IconDotsVertical size={17} />
                    </button>
                  </Menu.Target>
                  <Menu.Dropdown>
                    <Menu.Item color="red" leftSection={<IconTrash size={16} />} onClick={() => onDelete(setlist)}>
                      {t.common.delete}
                    </Menu.Item>
                  </Menu.Dropdown>
                </Menu>
              </Box>
            </Tooltip>
          ) : null}
        </div>
      </div>

      <div className={galleryStyles.meta}>
        <span className={galleryStyles.title} title={setlist.description}>
          {title || '—'}
        </span>
        {setlist.band_name ? (
          <span
            className={galleryStyles.bandPill}
            style={setlist.band_color ? { backgroundColor: setlist.band_color } : undefined}
          >
            {setlist.band_name}
          </span>
        ) : null}
        <span className={galleryStyles.subtitle}>
          {t.music.setlistCreatedBy}: {setlist.created_by_name || '—'}
        </span>
        {hasSongs ? (
          <Stack gap={2} className={galleryStyles.songList}>
            {items.slice(0, 3).map((item) => (
              <Text
                key={item.id}
                component="div"
                size="xs"
                c="dimmed"
                truncate
                title={`${item.order}. ${item.song_title}${
                  item.custom_key ? ` (${formatMusicalKey(item.custom_key)})` : ''
                }`}
              >
                {item.order}. {item.song_title}
                {item.custom_key ? (
                  <Text span c="grape">
                    {' '}
                    ({formatMusicalKey(item.custom_key)})
                  </Text>
                ) : null}
              </Text>
            ))}
            {items.length > 3 ? (
              <Text size="xs" c="dimmed">
                +{items.length - 3} {t.music.songCountLabel}
              </Text>
            ) : null}
          </Stack>
        ) : null}
      </div>
    </Card>
  );
}

function SetlistListCard({
  setlist,
  onEdit,
  onShare,
  onDelete,
}: {
  setlist: BandSetlist;
  onEdit: (s: BandSetlist) => void;
  onShare: (s: BandSetlist) => void;
  onDelete: (s: BandSetlist) => void;
}) {
  const { t, locale } = useLanguage();
  const items = sortedItems(setlist);

  return (
    <Paper withBorder radius="lg" p="md">
      <Group align="center" gap="md" wrap="wrap">
        <Box w={{ base: '100%', sm: 180 }} style={{ flexShrink: 0 }}>
          <SetlistCarousel setlist={setlist} height={104} />
        </Box>
        <Stack gap={6} style={{ flex: '1 1 280px', minWidth: 0 }}>
            <Box>
              <TruncatedText fw={700} single tooltip={setlist.description}>
                {toUpperCamelWords(setlist.description || '')}
              </TruncatedText>
              <Text c="dimmed" size="sm">{formatDateLabel(setlist.date, locale)}</Text>
            </Box>
          <Group gap={6}>
            {setlist.theme ? <Badge variant="light" size="sm">{setlist.theme}</Badge> : null}
            {setlist.band_name ? (
              <Badge variant="dot" color={setlist.band_color} size="sm">{setlist.band_name}</Badge>
            ) : null}
            {setlist.is_private ? <SetlistPrivateBadge size="sm" /> : null}
            <Badge variant="outline" color="gray" size="sm">
              {setlist.items.length} {t.music.songCountLabel}
            </Badge>
          </Group>
            <Stack gap={2}>
              {items.slice(0, 4).map((item) => (
                <TruncatedText
                  key={item.id}
                  size="xs"
                  c="dimmed"
                  single
                  tooltip={`${item.order}. ${item.song_title}${
                    item.custom_key ? ` (${formatMusicalKey(item.custom_key)})` : ''
                  }`}
                >
                  {item.order}. {item.song_title}
                  {item.custom_key ? (
                    <Text span c="grape"> ({formatMusicalKey(item.custom_key)})</Text>
                  ) : ''}
                </TruncatedText>
              ))}
            {items.length > 4 ? (
              <Text size="xs" c="dimmed">+{items.length - 4} {t.music.songCountLabel}</Text>
            ) : null}
          </Stack>
          <Text size="xs" c="dimmed" truncate>
            {t.music.setlistCreatedBy}: {setlist.created_by_name || '—'}
          </Text>
        </Stack>
        <Group justify="flex-end" style={{ flex: '0 0 auto' }}>
          <SetlistQuickActions
            setlist={setlist}
            onEdit={onEdit}
            onShare={onShare}
            onDelete={onDelete}
          />
        </Group>
      </Group>
    </Paper>
  );
}

function SetlistQuickActions({
  setlist,
  onEdit,
  onShare,
  onDelete,
}: {
  setlist: BandSetlist;
  onEdit: (s: BandSetlist) => void;
  onShare: (s: BandSetlist) => void;
  onDelete: (s: BandSetlist) => void;
}) {
  const { t } = useLanguage();
  const router = useRouter();
  const hasSongs = setlist.items.length > 0;
  const canEdit = !!setlist.can_edit;
  const canDelete = !!(setlist.can_delete ?? setlist.can_edit);

  return (
    <Group gap={6} wrap="nowrap">
      <Tooltip label={hasSongs ? t.music.setlistPlay : t.music.setlistPlayEmptyTip}>
        <span>
          <ActionIcon
            variant="filled"
            color={hasSongs ? 'blue' : 'gray'}
            size="md"
            disabled={!hasSongs}
            aria-label={t.music.setlistPlay}
            onClick={() => void router.push(`/setlists/${setlist.id}/play`)}
          >
            <IconPlayerPlay size={16} />
          </ActionIcon>
        </span>
      </Tooltip>
      <Tooltip label={t.music.setlistShare}>
        <ActionIcon
          variant="light"
          color="green"
          size="md"
          aria-label={t.music.setlistShare}
          onClick={() => onShare(setlist)}
        >
          <IconBrandWhatsapp size={18} />
        </ActionIcon>
      </Tooltip>
      {canEdit ? (
        <Tooltip label={t.music.editSetlist}>
          <ActionIcon
            variant="light"
            color="gray"
            size="md"
            aria-label={t.music.editSetlist}
            onClick={() => onEdit(setlist)}
          >
            <IconEdit size={18} />
          </ActionIcon>
        </Tooltip>
      ) : null}
      {canDelete ? (
        <Tooltip label={t.common.delete}>
          <ActionIcon
            variant="light"
            color="red"
            size="md"
            aria-label={t.common.delete}
            onClick={() => onDelete(setlist)}
          >
            <IconTrash size={18} />
          </ActionIcon>
        </Tooltip>
      ) : null}
    </Group>
  );
}

function SetlistTableView({
  setlists,
  onEdit,
  onShare,
  onDelete,
}: {
  setlists: BandSetlist[];
  onEdit: (s: BandSetlist) => void;
  onShare: (s: BandSetlist) => void;
  onDelete: (s: BandSetlist) => void;
}) {
  const { t, locale } = useLanguage();

  return (
    <Paper withBorder>
      <ListTable.ScrollContainer minWidth={900}>
        <ListTable>
          <ListTable.Thead>
            <ListTable.Tr>
              <ListTable.Th>{t.music.setlistDate}</ListTable.Th>
              <ListTable.Th>{t.music.setlistDescription}</ListTable.Th>
              <ListTable.Th>{t.music.setlistTheme}</ListTable.Th>
              <ListTable.Th>{t.music.setlistBand}</ListTable.Th>
              <ListTable.Th>{t.music.setlistSongs}</ListTable.Th>
              <ListTable.Th>{t.music.setlistCreatedBy}</ListTable.Th>
              <ListTable.Th></ListTable.Th>
            </ListTable.Tr>
          </ListTable.Thead>
          <ListTable.Tbody>
            {setlists.map((setlist) => {
              const items = sortedItems(setlist);
              return (
                <ListTable.Tr key={setlist.id}>
                  <ListTable.Td>
                    <Text size="sm" fw={600}>{formatDateLabel(setlist.date, locale)}</Text>
                  </ListTable.Td>
                  <ListTable.Td>
                    <Group gap={6}>
                      <Text size="sm">{toUpperCamelWords(setlist.description || '')}</Text>
                      {setlist.is_private ? <SetlistPrivateBadge size="xs" /> : null}
                    </Group>
                    {items.length > 0 ? (
                        <Stack gap={2} mt={4}>
                          {items.slice(0, 3).map((item) => (
                            <TruncatedText
                              key={item.id}
                              size="xs"
                              c="dimmed"
                              single
                              tooltip={`${item.order}. ${item.song_title}${
                                item.custom_key ? ` (${formatMusicalKey(item.custom_key)})` : ''
                              }`}
                            >
                              {item.order}. {item.song_title}
                              {item.custom_key ? (
                                <Text span c="grape"> ({formatMusicalKey(item.custom_key)})</Text>
                              ) : ''}
                            </TruncatedText>
                          ))}
                        {items.length > 3 ? (
                          <Text size="xs" c="dimmed">
                            +{items.length - 3} {t.music.songCountLabel}
                          </Text>
                        ) : null}
                      </Stack>
                    ) : null}
                  </ListTable.Td>
                  <ListTable.Td>
                    {setlist.theme ? (
                      <Badge variant="light">{setlist.theme}</Badge>
                    ) : (
                      <Text c="dimmed">—</Text>
                    )}
                  </ListTable.Td>
                  <ListTable.Td>
                    {setlist.band_name ? (
                      <Badge variant="dot" color={setlist.band_color}>{setlist.band_name}</Badge>
                    ) : (
                      <Text c="dimmed">—</Text>
                    )}
                  </ListTable.Td>
                  <ListTable.Td>
                    <Group gap={4}>
                      <IconMusic size={14} style={{ color: 'var(--mantine-color-dimmed)' }} />
                      <Text size="sm">{setlist.items.length} {t.music.songCountLabel}</Text>
                    </Group>
                  </ListTable.Td>
                  <ListTable.Td>
                    <Text size="sm">{setlist.created_by_name || '—'}</Text>
                  </ListTable.Td>
                  <ListTable.Td>
                    <Group gap={6} wrap="nowrap">
                      <PlaySetlistButton setlist={setlist} />
                      <SetlistActions
                        setlist={setlist}
                        canEdit={!!setlist.can_edit}
                        canDelete={!!(setlist.can_delete ?? setlist.can_edit)}
                        onEdit={onEdit}
                        onShare={onShare}
                        onDelete={onDelete}
                      />
                    </Group>
                  </ListTable.Td>
                </ListTable.Tr>
              );
            })}
          </ListTable.Tbody>
        </ListTable>
      </ListTable.ScrollContainer>
    </Paper>
  );
}

export default function SetlistsPage() {
  const { t } = useLanguage();
const fb = useFeedback();
  const { user } = useAuth();
  const { canManageMusic } = useRoleHelpers(user);

  const [month, setMonth] = useState(() => monthKey(new Date()));
  const [bandFilter, setBandFilter] = useState<string | null>(null);
  const [visibility, setVisibility] = useState<VisibilityFilter>('all');
  const [bands, setBands] = useState<Band[]>([]);
  const [setlists, setSetlists] = useState<BandSetlist[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<SetlistViewMode>('gallery');
  const [viewModeLoaded, setViewModeLoaded] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BandSetlist | null>(null);
  const [shareSetlist, setShareSetlist] = useState<BandSetlist | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const isCompact = useIsCompactList();

  const defaultMonth = monthKey(new Date());
  const filterCount =
    (bandFilter ? 1 : 0)
    + (visibility !== 'all' ? 1 : 0)
    + (month && month !== defaultMonth ? 1 : 0);

  const resetFilters = () => {
    setMonth(defaultMonth);
    setBandFilter(null);
    setVisibility('all');
    setPage(1);
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setSetlists(
        await musicApi.bandSetlists({
          month: month || undefined,
          band: bandFilter ? Number(bandFilter) : undefined,
          visibility,
        })
      );
    } catch (err) {
      fb.fromError(err, t.music.setlistsLoadFailed);
    } finally {
      setLoading(false);
    }
  }, [month, bandFilter, visibility]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    const stored = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
    if (isSetlistViewMode(stored)) setViewMode(stored);
    setViewModeLoaded(true);
  }, []);

  useEffect(() => {
    if (viewModeLoaded) {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, viewMode);
    }
  }, [viewMode, viewModeLoaded]);

  useEffect(() => {
    void musicApi.bands().then(setBands).catch(() => setBands([]));
  }, []);

  const pageItems = setlists.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const openNew = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const viewModeData = [
    {
      value: 'gallery',
      label: (
        <Center component="span" style={{ gap: 6 }}>
          <IconLayoutGrid size={15} />
          {t.music.galleryView}
        </Center>
      ),
    },
    {
      value: 'list',
      label: (
        <Center component="span" style={{ gap: 6 }}>
          <IconList size={15} />
          {t.music.cardsView}
        </Center>
      ),
    },
    {
      value: 'table',
      label: (
        <Center component="span" style={{ gap: 6 }}>
          <IconTable size={15} />
          {t.music.tableView}
        </Center>
      ),
    },
  ];

  const openEdit = (setlist: BandSetlist) => {
    if (!setlist.can_edit) return;
    setEditing(setlist);
    setModalOpen(true);
  };

  const remove = async (setlist: BandSetlist) => {
    if (!(setlist.can_delete ?? setlist.can_edit)) return;
    if (!window.confirm(t.music.deleteSetlistBody)) return;
    try {
      await musicApi.deleteBandSetlist(setlist.id);
      fb.success(t.music.setlistDeleted);
      void load();
    } catch (err) {
      fb.fromError(err, t.music.setlistDeleteFailed);
    }
  };

  return (
    <AuthGuard roles={['PASTOR', 'ADMIN_TECNICO', 'SECRETARIA', 'LOUVOR', 'MUSICO']}>
      <Layout>
        <PageHeader title={t.music.setlistsTitle} description={t.music.setlistsSubtitle}>
          {isCompact ? (
            <MobileListToolbar
              filtersLabel={t.common.filter}
              onOpenFilters={() => setFiltersOpen(true)}
              filterCount={filterCount}
              primary={
                canManageMusic ? (
                  <Button
                    size="sm"
                    px="xs"
                    leftSection={<IconPlus size={14} />}
                    onClick={openNew}
                  >
                    {t.music.newSetlist}
                  </Button>
                ) : null
              }
              menuLabel={t.music.setlistsTitle}
              testId="setlists-toolbar"
            />
          ) : (
          <Group gap="sm" justify="flex-end" wrap="wrap">
            <MonthPickerInput
              value={month ? `${month}-01` : null}
              onChange={(value) => {
                setMonth(value ? String(value).slice(0, 7) : '');
                setPage(1);
              }}
              placeholder={t.music.selectMonth}
              valueFormat="MMMM YYYY"
              clearable
              w={180}
              size="sm"
            />
            <Select
              placeholder={t.music.selectBand}
              data={bands.map((band) => ({ value: String(band.id), label: band.name }))}
              value={bandFilter}
              onChange={(value) => {
                setBandFilter(value);
                setPage(1);
              }}
              clearable
              searchable
              w={200}
              size="sm"
            />
            <Select
              placeholder={t.music.visibilityLabel}
              leftSection={<IconLock size={15} />}
              data={VISIBILITY_OPTIONS.map((option) => ({
                value: option.value,
                label: t.music[option.translationKey],
              }))}
              value={visibility}
              onChange={(value) => {
                setVisibility((value as VisibilityFilter) ?? 'all');
                setPage(1);
              }}
              allowDeselect={false}
              w={150}
              size="sm"
            />
            <SegmentedControl
              value={viewMode}
              onChange={(value) => setViewMode(value as SetlistViewMode)}
              size="xs"
              aria-label={t.music.viewModeLabel}
              data={viewModeData}
            />
            {canManageMusic ? (
              <Button leftSection={<IconPlus size={16} />} onClick={openNew} size="sm">
                {t.music.newSetlist}
              </Button>
            ) : null}
          </Group>
          )}
        </PageHeader>

        {isCompact ? (
          <Box mb="md">
            <SegmentedControl
              value={viewMode}
              onChange={(value) => setViewMode(value as SetlistViewMode)}
              size="xs"
              fullWidth
              aria-label={t.music.viewModeLabel}
              data={viewModeData}
            />
          </Box>
        ) : null}

        {loading ? (
          viewMode === 'gallery' ? (
            <SkeletonSongGallery
              count={PAGE_SIZE}
              cols={{ base: 1, xs: 2, sm: 2, md: 3, lg: 4 }}
              spacing="lg"
            />
          ) : viewMode === 'list' ? (
            <Stack gap="md">
              {Array.from({ length: PAGE_SIZE }).map((_, i) => (
                <Paper key={i} withBorder radius="lg" p="md">
                  <SkeletonMediaRow mediaWidth={220} mediaHeight={104} />
                </Paper>
              ))}
            </Stack>
          ) : (
            <Paper withBorder>
              <ListTable.ScrollContainer minWidth={900}>
                <SkeletonTableCells rows={PAGE_SIZE} columns={7} />
              </ListTable.ScrollContainer>
            </Paper>
          )
        ) : setlists.length === 0 ? (
          <Card withBorder p="xl">
            <EmptyState
              variant="center"
              icon={<IconMusic size={24} />}
              title={t.music.noSetlists}
              hint={t.music.addToSetlistHint}
            />
          </Card>
        ) : (
          <>
            {viewMode === 'gallery' ? (
              <SimpleGrid cols={{ base: 1, xs: 2, sm: 2, md: 3, lg: 4 }} spacing="lg">
                {pageItems.map((setlist) => (
                  <SetlistGalleryCard
                    key={setlist.id}
                    setlist={setlist}
                    onEdit={openEdit}
                    onShare={(item) => setShareSetlist(item)}
                    onDelete={(item) => void remove(item)}
                  />
                ))}
              </SimpleGrid>
            ) : null}

            {viewMode === 'list' ? (
              <Stack gap="md">
                {pageItems.map((setlist) => (
                  <SetlistListCard
                    key={setlist.id}
                    setlist={setlist}
                    onEdit={openEdit}
                    onShare={(item) => setShareSetlist(item)}
                    onDelete={(item) => void remove(item)}
                  />
                ))}
              </Stack>
            ) : null}

            {viewMode === 'table' ? (
              <SetlistTableView
                setlists={pageItems}
                onEdit={openEdit}
                onShare={(item) => setShareSetlist(item)}
                onDelete={(item) => void remove(item)}
              />
            ) : null}

            {setlists.length > PAGE_SIZE ? (
              <Group justify="center" py="sm">
                <Pagination
                  value={page}
                  onChange={setPage}
                  total={Math.max(1, Math.ceil(setlists.length / PAGE_SIZE))}
                  size="sm"
                />
              </Group>
            ) : null}
          </>
        )}

        <FilterDrawer
          opened={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          title={t.common.filter}
          clearLabel={t.common.clearFilters}
          clearDisabled={filterCount === 0}
          onClear={resetFilters}
          testId="setlists-filters"
        >
          <MonthPickerInput
            label={t.music.selectMonth}
            value={month ? `${month}-01` : null}
            onChange={(value) => {
              setMonth(value ? String(value).slice(0, 7) : '');
              setPage(1);
            }}
            valueFormat="MMMM YYYY"
            clearable
          />
          <Select
            label={t.music.selectBand}
            data={bands.map((band) => ({ value: String(band.id), label: band.name }))}
            value={bandFilter}
            onChange={(value) => {
              setBandFilter(value);
              setPage(1);
            }}
            clearable
            searchable
          />
          <Text size="sm" fw={500}>{t.music.visibilityLabel}</Text>
          <SegmentedControl
            fullWidth
            value={visibility}
            onChange={(value) => {
              setVisibility(value as VisibilityFilter);
              setPage(1);
            }}
            data={VISIBILITY_OPTIONS.map((option) => ({
              value: option.value,
              label: t.music[option.translationKey],
            }))}
          />
        </FilterDrawer>

        <SetlistsModal
          opened={modalOpen}
          onClose={() => setModalOpen(false)}
          editing={editing}
          onSaved={() => void load()}
        />

        <SetlistShareModal
          setlist={shareSetlist}
          onClose={() => setShareSetlist(null)}
        />
      </Layout>
    </AuthGuard>
  );
}

