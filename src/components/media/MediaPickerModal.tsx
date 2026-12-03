import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  Group,
  Modal,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { IconPlus, IconSearch } from '@tabler/icons-react';
import { useLanguage } from '../../i18n';
import { useFeedback } from '../../hooks/useFeedback';
import { mediaApi } from '../../api/media';
import type { PublicMediaEntry } from '../../server/publicMedia';
import type { MediaAsset } from '../../types';
import { ListPagination, PAGE_SIZE_OPTIONS } from '../ListPagination';
import MediaCard from './MediaCard';
import MediaUploadModal from './MediaUploadModal';

interface MediaPickerModalProps {
  opened: boolean;
  onClose: () => void;
  onSelect: (item: MediaAsset) => void;
  publicAssets?: PublicMediaEntry[];
}

export default function MediaPickerModal({
  opened,
  onClose,
  onSelect,
  publicAssets = [],
}: MediaPickerModalProps) {
  const { t } = useLanguage();
  const fb = useFeedback();
  const [apiItems, setApiItems] = useState<MediaAsset[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [debouncedSearch] = useDebouncedValue(search, 300);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE_OPTIONS[1]);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(() => {
    setLoading(true);
    mediaApi
      .allResponse({ kind: 'IMAGE', ordering: '-created_at' })
      .then((data) => {
        setApiItems((data.results ?? []).filter((item) => item.kind === 'IMAGE'));
      })
      .catch((err) => {
        setApiItems([]);
        fb.fromError(err, t.media.loadFailed);
      })
      .finally(() => setLoading(false));
  }, [fb, t.media.loadFailed]);

  useEffect(() => {
    if (opened) load();
  }, [opened, load, reloadKey]);

  const publicItems = useMemo<MediaAsset[]>(
    () =>
      publicAssets
        .filter((asset) => asset.kind === 'IMAGE')
        .map((asset) => ({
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
    () => [...publicItems, ...apiItems],
    [publicItems, apiItems],
  );

  const filteredItems = useMemo(() => {
    const needle = debouncedSearch.trim().toLocaleLowerCase();
    if (!needle) return allItems;
    return allItems.filter(
      (item) =>
        item.name.toLocaleLowerCase().includes(needle) ||
        item.source_label.toLocaleLowerCase().includes(needle),
    );
  }, [allItems, debouncedSearch]);

  const total = filteredItems.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const pagedItems = useMemo(
    () => filteredItems.slice((page - 1) * pageSize, page * pageSize),
    [filteredItems, page, pageSize],
  );

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  useEffect(() => {
    if (!opened) {
      setSearch('');
      setPage(1);
    }
  }, [opened]);

  const handleUploaded = (asset: MediaAsset) => {
    setReloadKey((value) => value + 1);
    onSelect(asset);
    onClose();
  };

  return (
    <>
      <Modal
        opened={opened}
        onClose={onClose}
        title={t.media.pickerTitle}
        size="xl"
        centered
      >
        <Stack gap="md">
          <Group justify="space-between" wrap="wrap">
            <TextInput
              flex={1}
              miw={220}
              placeholder={t.media.search}
              leftSection={<IconSearch size={16} />}
              value={search}
              onChange={(event) => {
                setSearch(event.currentTarget.value);
                setPage(1);
              }}
            />
            <Button
              leftSection={<IconPlus size={16} />}
              onClick={() => setUploadOpen(true)}
            >
              {t.media.uploadNew}
            </Button>
          </Group>

          {loading && allItems.length === 0 ? (
            <Text size="sm" c="dimmed" ta="center" py="xl">
              {t.media.loading}
            </Text>
          ) : !loading && filteredItems.length === 0 ? (
            <Text size="sm" c="dimmed" ta="center" py="xl">
              {t.media.noImages}
            </Text>
          ) : (
            <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="sm">
              {pagedItems.map((item) => (
                <MediaCard
                  key={item.id}
                  item={item}
                  compact
                  onSelect={(selected) => {
                    onSelect(selected);
                    onClose();
                  }}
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
            testId="media-picker-pagination"
          />
        </Stack>
      </Modal>

      <MediaUploadModal
        opened={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploaded={handleUploaded}
      />
    </>
  );
}
