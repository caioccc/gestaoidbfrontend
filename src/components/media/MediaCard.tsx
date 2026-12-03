import React from 'react';
import {
  ActionIcon,
  Badge,
  Box,
  Card,
  Group,
  Stack,
  Text,
  Tooltip,
} from '@mantine/core';
import {
  IconCopy,
  IconDownload,
  IconEye,
  IconFile,
  IconFileTypeDoc,
  IconFileTypePdf,
  IconFileTypeXls,
  IconPhoto,
  IconTrash,
} from '@tabler/icons-react';
import { useLanguage } from '../../i18n';
import { useFeedback } from '../../hooks/useFeedback';
import type { MediaAsset } from '../../types';
import { downloadUrl, formatBytes, isImage, mediaExtension } from '../../utils/media';

interface MediaCardProps {
  item: MediaAsset;
  onRemove?: (item: MediaAsset) => void;
  onPreview?: (item: MediaAsset) => void;
  onSelect?: (item: MediaAsset) => void;
  selected?: boolean;
  compact?: boolean;
}

function FileIcon({ name }: { name: string }) {
  const extension = mediaExtension(name);
  if (extension === 'pdf') return <IconFileTypePdf size={34} />;
  if (['doc', 'docx'].includes(extension)) return <IconFileTypeDoc size={34} />;
  if (['xls', 'xlsx', 'csv'].includes(extension)) return <IconFileTypeXls size={34} />;
  if (['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'svg', 'avif'].includes(extension)) {
    return <IconPhoto size={34} />;
  }
  return <IconFile size={34} />;
}

export default function MediaCard({
  item,
  onRemove,
  onPreview,
  onSelect,
  selected = false,
  compact = false,
}: MediaCardProps) {
  const { t } = useLanguage();
  const fb = useFeedback();
  const previewHeight = compact ? 110 : 150;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(item.url);
      fb.success(t.media.copiedLink);
    } catch {
      fb.error(t.media.copyError);
    }
  };

  const copyImage = async () => {
    try {
      const response = await fetch(item.url);
      const blob = await response.blob();
      await navigator.clipboard.write([
        new ClipboardItem({ [blob.type || 'image/png']: blob }),
      ]);
      fb.success(t.media.copiedImage);
    } catch {
      fb.error(t.media.copyError);
    }
  };

  return (
    <Card
      withBorder
      radius="md"
      p="sm"
      onClick={onSelect ? () => onSelect(item) : undefined}
      style={{
        cursor: onSelect ? 'pointer' : undefined,
        borderColor: selected ? 'var(--mantine-color-blue-6)' : undefined,
        boxShadow: selected ? '0 0 0 2px var(--mantine-color-blue-2)' : undefined,
      }}
      data-testid="media-card"
    >
      <Card.Section>
        <Box
          h={previewHeight}
          bg="var(--mantine-color-gray-1)"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        >
          {isImage(item) ? (
            <img
              src={item.url}
              alt={item.name}
              loading="lazy"
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : (
            <Stack align="center" gap={4} c="dimmed">
              <FileIcon name={item.name} />
              <Text size="xs" tt="uppercase" fw={700}>
                {mediaExtension(item.name) || 'arquivo'}
              </Text>
            </Stack>
          )}
        </Box>
      </Card.Section>

      <Stack gap={6} mt="xs">
        <Text size="sm" fw={600} lineClamp={2} title={item.name}>
          {item.name}
        </Text>
        <Group gap={6} wrap="wrap">
          <Badge size="xs" variant="light" color={item.is_library ? 'blue' : 'gray'}>
            {item.source_label}
          </Badge>
          {item.size ? (
            <Text size="xs" c="dimmed">
              {formatBytes(item.size)}
            </Text>
          ) : null}
          {!item.can_delete ? (
            <Badge size="xs" variant="outline" color="gray">
              {t.media.readOnly}
            </Badge>
          ) : null}
        </Group>

        <Group gap={4} justify="space-between" wrap="nowrap">
          <Group gap={2} wrap="nowrap">
            {onPreview ? (
              <Tooltip label={t.media.preview}>
                <ActionIcon
                  variant="subtle"
                  aria-label={t.media.preview}
                  onClick={(event) => {
                    event.stopPropagation();
                    onPreview(item);
                  }}
                >
                  <IconEye size={16} />
                </ActionIcon>
              </Tooltip>
            ) : null}
            <Tooltip label={t.media.download}>
              <ActionIcon
                component="a"
                href={downloadUrl(item.url, item.name)}
                target="_blank"
                rel="noopener noreferrer"
                download={item.name}
                variant="subtle"
                aria-label={t.media.download}
                onClick={(event) => event.stopPropagation()}
              >
                <IconDownload size={16} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label={t.media.copyLink}>
              <ActionIcon
                variant="subtle"
                aria-label={t.media.copyLink}
                onClick={(event) => {
                  event.stopPropagation();
                  void copyLink();
                }}
              >
                <IconCopy size={16} />
              </ActionIcon>
            </Tooltip>
            {isImage(item) ? (
              <Tooltip label={t.media.copyImage}>
                <ActionIcon
                  variant="subtle"
                  aria-label={t.media.copyImage}
                  onClick={(event) => {
                    event.stopPropagation();
                    void copyImage();
                  }}
                >
                  <IconPhoto size={16} />
                </ActionIcon>
              </Tooltip>
            ) : null}
          </Group>
          {item.can_delete && onRemove ? (
            <Tooltip label={t.media.remove}>
              <ActionIcon
                color="red"
                variant="subtle"
                aria-label={t.media.remove}
                onClick={(event) => {
                  event.stopPropagation();
                  onRemove(item);
                }}
              >
                <IconTrash size={16} />
              </ActionIcon>
            </Tooltip>
          ) : null}
        </Group>
      </Stack>
    </Card>
  );
}
