import { ActionIcon, Box, Button, Group, Image, Stack, Text, ThemeIcon } from '@mantine/core';
import { Dropzone, type FileRejection, IMAGE_MIME_TYPE } from '@mantine/dropzone';
import { IconPhoto, IconTrash, IconUpload } from '@tabler/icons-react';
import { useCFOTranslation } from '../../i18n/cfo';
import { useLanguage } from '../../i18n';
import { useFeedback } from '../../hooks/useFeedback';

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_DIMENSION = 800;
const QUALITY = 0.82;

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = document.createElement('img');
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('invalid image'));
    };
    img.src = url;
  });
}

export interface EnrollmentPhotoUploadProps {
  value?: string | null;
  onChange?: (dataUrl: string | null) => void;
  label?: string;
  disabled?: boolean;
}

export default function EnrollmentPhotoUpload({
  value,
  onChange,
  label,
  disabled = false,
}: EnrollmentPhotoUploadProps) {
  const { t, locale } = useLanguage();
  const cfo = useCFOTranslation(locale);
  const fb = useFeedback();

  const handleDrop = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    try {
      const img = await loadImage(file);
      const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        fb.error(t.imageUpload.invalidImage);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      onChange?.(canvas.toDataURL('image/jpeg', QUALITY));
    } catch {
      fb.error(t.imageUpload.invalidImage);
    }
  };

  const handleReject = (rejections: FileRejection[]) => {
    const code = rejections[0]?.errors?.[0]?.code;
    const message =
      code === 'file-too-large'
        ? t.imageUpload.fileTooLarge
        : code === 'file-invalid-type'
          ? t.imageUpload.invalidFileType
          : t.imageUpload.invalidImage;
    fb.error(message);
  };

  const dropzoneProps = {
    onDrop: handleDrop,
    onReject: handleReject,
    accept: IMAGE_MIME_TYPE,
    maxSize: MAX_FILE_SIZE,
    maxFiles: 1,
    multiple: false,
    disabled,
    radius: 'md' as const,
  };

  return (
    <Box>
      {label && (
        <Text size="sm" fw={500} mb={4}>
          {label}
        </Text>
      )}
      {value ? (
        <Stack gap="xs">
          <Box pos="relative" maw={280} w="100%" mx="auto">
            <Image
              src={value}
              alt={label || cfo.studentPhoto}
              radius="md"
              h={200}
              w="100%"
              fit="cover"
            />
            {!disabled && (
              <ActionIcon
                color="red"
                variant="filled"
                radius="xl"
                size="sm"
                style={{ position: 'absolute', top: 8, right: 8 }}
                onClick={() => onChange?.(null)}
                aria-label={cfo.delete}
              >
                <IconTrash size={14} />
              </ActionIcon>
            )}
          </Box>
          {!disabled && (
            <Dropzone
              {...dropzoneProps}
              p="xs"
              style={{
                border: '2px dashed var(--mantine-color-gray-4)',
              }}
              data-testid="enrollment-photo-change-dropzone"
            >
              <Group
                justify="center"
                align="center"
                gap="xs"
                style={{ pointerEvents: 'none' }}
              >
                <IconUpload size={14} style={{ color: 'var(--mantine-color-dimmed)' }} />
                <Text size="xs" c="dimmed" ta="center">
                  {cfo.photoChangeText}
                </Text>
              </Group>
            </Dropzone>
          )}
        </Stack>
      ) : (
        <Dropzone
          {...dropzoneProps}
          p="lg"
          style={{
            border: '2px dashed var(--mantine-color-blue-5)',
          }}
          data-testid="enrollment-photo-dropzone"
        >
          <Stack
            align="center"
            justify="center"
            gap="xs"
            style={{ pointerEvents: 'none', minHeight: 170 }}
          >
            <ThemeIcon size={42} radius="xl" variant="light" color="blue">
              <IconPhoto size={24} />
            </ThemeIcon>
            <Text fw={600} size="sm" ta="center">
              {cfo.photoUploadDropText}
            </Text>
            <Button
              size="sm"
              variant="light"
              leftSection={<IconUpload size={16} />}
              tabIndex={-1}
            >
              {cfo.photoUploadButton}
            </Button>
            <Text size="xs" c="dimmed" ta="center">
              {cfo.photoUploadFormats}
            </Text>
          </Stack>
        </Dropzone>
      )}
    </Box>
  );
}
