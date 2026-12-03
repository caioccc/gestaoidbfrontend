import React, { useState } from 'react';
import {
  Button,
  Group,
  Modal,
  Stack,
  Text,
} from '@mantine/core';
import { Dropzone, FileRejection } from '@mantine/dropzone';
import { IconFile, IconUpload, IconX } from '@tabler/icons-react';
import { useLanguage } from '../../i18n';
import { useFeedback } from '../../hooks/useFeedback';
import { mediaApi } from '../../api/media';
import type { MediaAsset } from '../../types';
import { formatBytes } from '../../utils/media';

export const MEDIA_ACCEPT = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/bmp',
  'image/avif',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'text/csv',
  'application/zip',
  'application/x-zip-compressed',
];

interface MediaUploadModalProps {
  opened: boolean;
  onClose: () => void;
  onUploaded?: (asset: MediaAsset) => void;
}

export default function MediaUploadModal({
  opened,
  onClose,
  onUploaded,
}: MediaUploadModalProps) {
  const { t } = useLanguage();
  const fb = useFeedback();
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  const reset = () => {
    setFile(null);
    setLoading(false);
  };

  const close = () => {
    reset();
    onClose();
  };

  const handleDrop = (files: File[]) => {
    setFile(files[0] ?? null);
  };

  const handleReject = (rejections: FileRejection[]) => {
    const code = rejections[0]?.errors?.[0]?.code;
    if (code === 'file-too-large') {
      fb.error(t.media.fileTooLarge);
    } else {
      fb.error(t.media.invalidFileType);
    }
  };

  const upload = async () => {
    if (!file) return;
    setLoading(true);
    try {
      const asset = await mediaApi.upload(file);
      fb.success(t.media.uploaded);
      onUploaded?.(asset);
      close();
    } catch (err) {
      fb.fromError(err, t.media.uploadFailed);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      opened={opened}
      onClose={close}
      title={t.media.upload}
      size="lg"
      centered
    >
      <Stack gap="md">
        <Text size="sm" c="dimmed">
          {t.media.uploadHint}
        </Text>
        <Dropzone
          onDrop={handleDrop}
          onReject={handleReject}
          accept={MEDIA_ACCEPT}
          maxSize={25 * 1024 * 1024}
          maxFiles={1}
          multiple={false}
          data-testid="media-upload-dropzone"
        >
          <Group justify="center" gap="md" mih={160} style={{ pointerEvents: 'none' }}>
            <IconUpload size={40} stroke={1.5} />
            <Stack gap={4} ta="center">
              <Text size="sm" fw={600}>
                {t.media.dropHere}
              </Text>
              <Text size="xs" c="dimmed">
                {file ? `${file.name} · ${formatBytes(file.size)}` : t.media.uploadHint}
              </Text>
            </Stack>
          </Group>
        </Dropzone>

        {file ? (
          <Group justify="space-between">
            <Group gap={6}>
              <IconFile size={18} />
              <Text size="sm" lineClamp={1}>
                {file.name}
              </Text>
            </Group>
            <Button
              variant="subtle"
              color="gray"
              leftSection={<IconX size={16} />}
              onClick={() => setFile(null)}
            >
              {t.media.removeFile}
            </Button>
          </Group>
        ) : null}

        <Group justify="flex-end">
          <Button variant="default" onClick={close}>
            {t.media.cancel}
          </Button>
          <Button onClick={upload} loading={loading} disabled={!file}>
            {t.media.send}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
