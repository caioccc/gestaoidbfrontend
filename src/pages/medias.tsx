import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  Group,
  Modal,
  SegmentedControl,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { GetStaticProps } from 'next';
import { useDebouncedValue } from '@mantine/hooks';
import {
  IconPhoto,
  IconPlus,
  IconSearch,
} from '@tabler/icons-react';
import AuthGuard from '../components/AuthGuard';
import Layout from '../components/Layout';
import PageHeader from '../components/PageHeader';
import EmptyState from '../components/EmptyState';
import { ListPagination, PAGE_SIZE_OPTIONS } from '../components/ListPagination';
import MediaCard from '../components/media/MediaCard';
import MediaPreviewModal from '../components/media/MediaPreviewModal';
import MediaUploadModal from '../components/media/MediaUploadModal';
import { mediaApi } from '../api/media';
import { useLanguage } from '../i18n';
import { useFeedback } from '../hooks/useFeedback';
import { listPublicMediaEntries } from '../server/publicMedia';
import type { PublicMediaEntry } from '../server/publicMedia';
import type { MediaAsset } from '../types';

const ACCESS_ROLES = ['PASTOR', 'ADMIN_TECNICO', 'SECRETARIA', 'TESOUREIRO', 'LIDER'];

function isConflict(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'response' in err &&
    (err as { response?: { status?: number } }).response?.status === 409
  );
}

function MediaLibraryContent({ publicAssets = [] }: { publicAssets?: PublicMediaEntry[] }) {
  const { t } = useLanguage();
  const fb = useFeedback();
  const [apiItems, setApiItems] = useState<MediaAsset[]>([]);
  const [sources, setSources] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch] = useDebouncedValue(search, 300);
  const [kind, setKind] = useState('ALL');
  const [source, setSource] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE_OPTIONS[1]);
  const [reloadKey, setReloadKey] = useState(0);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [toDelete, setToDelete] = useState<MediaAsset | null>(null);
  const [toPreview, setToPreview] = useState<MediaAsset | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    mediaApi
      .allResponse({ ordering: '-created_at' })
      .then((data) => {
        setApiItems(data.results ?? []);
        if (data.sources) setSources(data.sources);
      })
      .catch((err) => {
        setApiItems([]);
        fb.fromError(err, t.media.loadFailed);
      })
      .finally(() => setLoading(false));
  }, [fb, t.media.loadFailed]);

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  const publicItems = useMemo<MediaAsset[]>(
    () =>
      publicAssets.map((asset) => ({
        id: `public:${asset.name}`,
        name: asset.name,
        url: asset.url,
        kind: asset.kind,
        mime_type: '',
        size: asset.size,
        source: 'public',
        source_label: t.media.publicSource,
        created_at: asset.created_at,
        can_delete: false,
        is_library: false,
        created_by_name: '',
      })),
    [publicAssets, t.media.publicSource],
  );

  const allItems = useMemo(
    () => [...apiItems, ...publicItems],
    [apiItems, publicItems],
  );

  const filteredItems = useMemo(() => {
    const needle = debouncedSearch.trim().toLocaleLowerCase();
    const filtered = allItems.filter((item) => {
      if (
        needle &&
        !item.name.toLocaleLowerCase().includes(needle) &&
        !item.source_label.toLocaleLowerCase().includes(needle)
      ) {
        return false;
      }
      if (kind !== 'ALL' && item.kind !== kind) return false;
      if (source && item.source !== source) return false;
      return true;
    });
    return [...filtered].sort((a, b) => {
      const aTime = a.created_at ? Date.parse(a.created_at) : 0;
      const bTime = b.created_at ? Date.parse(b.created_at) : 0;
      if (aTime !== bTime) return bTime - aTime;
      return a.name.localeCompare(b.name, 'pt-BR');
    });
  }, [allItems, debouncedSearch, kind, source]);

  const total = filteredItems.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const pagedItems = useMemo(
    () => filteredItems.slice((page - 1) * pageSize, page * pageSize),
    [filteredItems, page, pageSize],
  );

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const remove = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await mediaApi.remove(toDelete.id);
      fb.success(t.media.removed);
      setToDelete(null);
      setReloadKey((value) => value + 1);
    } catch (err) {
      if (isConflict(err)) {
        fb.error(t.media.removeInUse);
      } else {
        fb.fromError(err, t.media.removeFailed);
      }
    } finally {
      setDeleting(false);
    }
  };

  const sourceOptions = [
    { value: '', label: t.media.allSources },
    ...Object.entries({ ...sources, public: t.media.publicSource }).map(
      ([value, label]) => ({ value, label }),
    ),
  ];

  return (
    <Layout>
      <PageHeader title={t.media.title} description={t.media.subtitle}>
        <Button leftSection={<IconPlus size={16} />} onClick={() => setUploadOpen(true)}>
          {t.media.add}
        </Button>
      </PageHeader>

      <Group justify="space-between" mb="md" wrap="wrap">
        <TextInput
          flex={1}
          miw={240}
          placeholder={t.media.search}
          leftSection={<IconSearch size={16} />}
          value={search}
          onChange={(event) => {
            setSearch(event.currentTarget.value);
            setPage(1);
          }}
        />
        <SegmentedControl
          value={kind}
          onChange={(value) => {
            setKind(value);
            setPage(1);
          }}
          data={[
            { value: 'ALL', label: t.media.allKinds },
            { value: 'IMAGE', label: t.media.images },
            { value: 'FILE', label: t.media.files },
          ]}
        />
        <Select
          placeholder={t.media.source}
          data={sourceOptions}
          value={source ?? ''}
          onChange={(value) => {
            setSource(value || null);
            setPage(1);
          }}
          w={200}
          allowDeselect={false}
        />
      </Group>

      {loading && allItems.length === 0 ? (
        <Text size="sm" c="dimmed">
          {t.media.loading}
        </Text>
      ) : filteredItems.length === 0 ? (
        <EmptyState
          icon={<IconPhoto size={24} />}
          title={t.media.empty}
          hint={t.media.emptyHint}
        />
      ) : (
        <SimpleGrid cols={{ base: 1, sm: 2, md: 3, lg: 4 }} spacing="md">
          {pagedItems.map((item) => (
            <MediaCard
              key={item.id}
              item={item}
              onPreview={(asset) => setToPreview(asset)}
              onRemove={(asset) => setToDelete(asset)}
            />
          ))}
        </SimpleGrid>
      )}

      <ListPagination
        page={page}
        onPageChange={setPage}
        pageSize={pageSize}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(1);
        }}
        total={total}
        totalPages={totalPages}
        rangeStart={total === 0 ? 0 : (page - 1) * pageSize + 1}
        rangeEnd={Math.min(page * pageSize, total)}
        testId="media-pagination"
      />

      <MediaUploadModal
        opened={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploaded={() => setReloadKey((value) => value + 1)}
      />

      <MediaPreviewModal
        opened={!!toPreview}
        item={toPreview}
        onClose={() => setToPreview(null)}
      />

      <Modal
        opened={!!toDelete}
        onClose={() => setToDelete(null)}
        title={t.media.removeTitle}
        centered
      >
        <Stack gap="md">
          <Text size="sm">{t.media.removeBody}</Text>
          {toDelete ? (
            <Text size="sm" fw={600} lineClamp={2}>
              {toDelete.name}
            </Text>
          ) : null}
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setToDelete(null)}>
              {t.media.cancel}
            </Button>
            <Button color="red" loading={deleting} onClick={remove}>
              {t.media.confirmRemove}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Layout>
  );
}

interface MediasPageProps {
  publicAssets: PublicMediaEntry[];
}

export const getStaticProps: GetStaticProps<MediasPageProps> = async () => ({
  props: { publicAssets: listPublicMediaEntries() },
  revalidate: 3600,
});

export default function MediasPage({ publicAssets = [] }: MediasPageProps) {
  return (
    <AuthGuard roles={ACCESS_ROLES}>
      <MediaLibraryContent publicAssets={publicAssets} />
    </AuthGuard>
  );
}
