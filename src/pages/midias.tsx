import React, { useState } from 'react';
import { GetStaticProps } from 'next';
import Head from 'next/head';
import Link from 'next/link';
import {
  Anchor,
  Badge,
  Button,
  Card,
  Container,
  Group,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { IconArrowLeft, IconDownload, IconEye, IconFileTypePdf, IconPhoto } from '@tabler/icons-react';
import { useLanguage } from '../i18n';
import { site } from '../data/landingContent';
import { listPublicMediaEntries } from '../server/publicMedia';
import MediaPreviewModal from '../components/media/MediaPreviewModal';

const DRIVE_URL =
  'https://drive.google.com/drive/folders/1BvwXAB0hUsnpdUmxkysEoajcjXyoKgXI';

interface PublicLogo {
  name: string;
  url: string;
  kind: 'IMAGE' | 'FILE';
}

interface MidiasPageProps {
  logos: PublicLogo[];
}

export const getStaticProps: GetStaticProps<MidiasPageProps> = async () => ({
  props: { logos: listPublicMediaEntries() },
  revalidate: 3600,
});

function displayName(name: string): string {
  return name
    .replace(/\.(png|jpe?g|webp|gif|bmp|svg|avif|pdf)$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export default function MidiasPage({ logos = [] }: MidiasPageProps) {
  const { t } = useLanguage();
  const [toPreview, setToPreview] = useState<PublicLogo | null>(null);
  const imageCount = logos.filter((item) => item.kind === 'IMAGE').length;

  return (
    <>
      <Head>
        <title>{`${t.publicMedia.title} | ${site.fullName}`}</title>
        <meta name="description" content={t.publicMedia.subtitle} />
      </Head>

      <div
        style={{
          minHeight: '100vh',
          background: 'linear-gradient(180deg, #f7f3ea 0%, #ffffff 45%)',
        }}
      >
        <Container size="xl" py="xl">
          <Group justify="space-between" mb="xl" wrap="wrap">
            <Link href="/" style={{ textDecoration: 'none' }}>
              <Group gap="sm">
                <img
                  src="/android-icon-192x192.png"
                  alt={site.fullName}
                  width={44}
                  height={44}
                  style={{ objectFit: 'contain' }}
                />
                <Stack gap={0}>
                  <Text fw={700} c="#071b3a" lh={1.2}>
                    {site.name}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {t.publicMedia.back}
                  </Text>
                </Stack>
              </Group>
            </Link>
            <Button
              component="a"
              href={DRIVE_URL}
              target="_blank"
              rel="noopener noreferrer"
              variant="filled"
              color="blue"
            >
              {t.publicMedia.openDrive}
            </Button>
          </Group>

          <Stack gap="xs" mb="xl">
            <Title order={1} c="#071b3a">
              {t.publicMedia.title}
            </Title>
            <Text c="dimmed" maw={720}>
              {t.publicMedia.subtitle}
            </Text>
            <Group gap="xs">
              <Badge variant="light" color="blue" leftSection={<IconPhoto size={12} />}>
                {t.publicMedia.imageCount.replace('{count}', String(imageCount))}
              </Badge>
            </Group>
          </Stack>

          {logos.length === 0 ? (
            <Text c="dimmed" ta="center" py="xl">
              {t.publicMedia.empty}
            </Text>
          ) : (
            <SimpleGrid cols={{ base: 2, sm: 3, md: 4, lg: 5 }} spacing="md">
              {logos.map((item) => (
                <Card
                  key={item.name}
                  withBorder
                  radius="md"
                  padding="sm"
                  style={{ background: '#fff' }}
                >
                  <Card.Section>
                    {item.kind === 'IMAGE' ? (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ display: 'block' }}
                      >
                        <div
                          style={{
                            height: 120,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            background: '#f8f9fa',
                            padding: 8,
                          }}
                        >
                          <img
                            src={item.url}
                            alt={displayName(item.name)}
                            loading="lazy"
                            style={{
                              maxWidth: '100%',
                              maxHeight: '100%',
                              objectFit: 'contain',
                            }}
                          />
                        </div>
                      </a>
                    ) : (
                      <div
                        style={{
                          height: 120,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          background: '#f8f9fa',
                        }}
                      >
                        <IconFileTypePdf size={44} color="#d6336c" />
                      </div>
                    )}
                  </Card.Section>
                  <Text size="xs" fw={600} mt="sm" lineClamp={2} title={item.name}>
                    {displayName(item.name)}
                  </Text>
                  <Group gap="sm" mt={4}>
                    <Anchor
                      component="button"
                      type="button"
                      onClick={() => setToPreview(item)}
                      size="xs"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                    >
                      <IconEye size={14} /> {t.media.preview}
                    </Anchor>
                    <Anchor
                      href={item.url}
                      download={item.name}
                      target="_blank"
                      rel="noopener noreferrer"
                      size="xs"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                    >
                      <IconDownload size={14} /> {t.publicMedia.download}
                    </Anchor>
                  </Group>
                </Card>
              ))}
            </SimpleGrid>
          )}

          <Group justify="center" mt="xl">
            <Button
              component={Link}
              href="/"
              variant="subtle"
              leftSection={<IconArrowLeft size={16} />}
            >
              {t.publicMedia.back}
            </Button>
          </Group>
        </Container>
      </div>

      <MediaPreviewModal
        opened={!!toPreview}
        item={toPreview}
        onClose={() => setToPreview(null)}
      />
    </>
  );
}
