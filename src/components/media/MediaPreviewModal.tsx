import React from 'react';
import {
  ActionIcon,
  Box,
  Button,
  Group,
  Modal,
  Stack,
  Text,
} from '@mantine/core';
import { IconDownload, IconExternalLink, IconFile } from '@tabler/icons-react';
import { useLanguage } from '../../i18n';
import type { MediaKind } from '../../types';
import { downloadUrl, mediaExtension } from '../../utils/media';

export interface PreviewableMedia {
  name: string;
  url: string;
  kind?: MediaKind;
  mime_type?: string | null;
}

interface MediaPreviewModalProps {
  opened: boolean;
  item: PreviewableMedia | null;
  onClose: () => void;
}

const IMAGE_EXTENSIONS = new Set([
  'jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'svg', 'avif',
]);

type PreviewMode = 'image' | 'pdf' | 'other';

function previewMode(item: PreviewableMedia): PreviewMode {
  const extension = mediaExtension(item.name);
  const mime = (item.mime_type || '').toLowerCase();
  if (item.kind === 'IMAGE' || mime.startsWith('image/') || IMAGE_EXTENSIONS.has(extension)) {
    return 'image';
  }
  if (extension === 'pdf' || mime === 'application/pdf') return 'pdf';
  return 'other';
}

export default function MediaPreviewModal({
  opened,
  item,
  onClose,
}: MediaPreviewModalProps) {
  const { t } = useLanguage();
  const mode = item ? previewMode(item) : 'other';

  const title = item ? (
    <Group gap="xs" wrap="nowrap">
      <Text fw={600} size="sm" lineClamp={1} title={item.name}>
        {item.name}
      </Text>
      <ActionIcon
        component="a"
        href={downloadUrl(item.url, item.name)}
        download={item.name}
        target="_blank"
        rel="noopener noreferrer"
        variant="subtle"
        color="gray"
        aria-label={t.media.download}
      >
        <IconDownload size={16} />
      </ActionIcon>
      <ActionIcon
        component="a"
        href={item.url}
        target="_blank"
        rel="noopener noreferrer"
        variant="subtle"
        color="gray"
        aria-label={t.media.openOriginal}
      >
        <IconExternalLink size={16} />
      </ActionIcon>
    </Group>
  ) : undefined;

  return (
    <Modal
      opened={opened && !!item}
      onClose={onClose}
      fullScreen
      title={title}
      styles={{
        content: {
          display: 'flex',
          flexDirection: 'column',
          background: '#0b0b0d',
        },
        header: { background: '#17171b', color: '#fff' },
        title: { color: '#fff', flex: 1, minWidth: 0 },
        close: { color: '#fff' },
        body: {
          flex: 1,
          minHeight: 0,
          padding: 0,
          display: 'flex',
        },
      }}
    >
      {!item ? null : mode === 'image' ? (
        <Box
          style={{
            flex: 1,
            minHeight: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <img
            src={item.url}
            alt={item.name}
            style={{
              maxWidth: '100%',
              maxHeight: '100%',
              objectFit: 'contain',
            }}
          />
        </Box>
      ) : mode === 'pdf' ? (
        <iframe
          src={item.url}
          title={item.name}
          style={{ width: '100%', height: '100%', border: 0, background: '#fff' }}
        />
      ) : (
        <Stack align="center" justify="center" gap="sm" style={{ flex: 1, padding: 24 }}>
          <IconFile size={56} color="#868e96" />
          <Text c="white" fw={600} ta="center" style={{ wordBreak: 'break-word' }}>
            {item.name}
          </Text>
          <Text c="dimmed" size="sm" ta="center" maw={420}>
            {t.media.previewUnavailable}
          </Text>
          <Button
            component="a"
            href={downloadUrl(item.url, item.name)}
            download={item.name}
            target="_blank"
            rel="noopener noreferrer"
            leftSection={<IconDownload size={16} />}
          >
            {t.media.download}
          </Button>
        </Stack>
      )}
    </Modal>
  );
}
