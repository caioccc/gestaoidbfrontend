import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';
import { Badge, Button, Container, Group, Image, Paper, Stack, Text, Title } from '@mantine/core';
import { IconDownload } from '@tabler/icons-react';
import apiClient from '../../../api/client';

export default function PublicGCMaterialPage() {
  const router = useRouter();
  const { codigo } = router.query;
  const [item, setItem] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!codigo) return;
    apiClient.get(`/api/accounts/public/gc-materials/${codigo}/`).then(r => setItem(r.data)).catch(() => setError('Material não encontrado ou indisponível.'));
  }, [codigo]);

  return (
    <Container size="md" py="xl">
      {!item && !error && <Text c="dimmed">Carregando...</Text>}
      {error && <Paper withBorder p="xl"><Text c="red">{error}</Text></Paper>}
      {item && (
        <Paper withBorder p="xl" radius="md">
          <Stack>
            <Group justify="space-between">
              <div>
                <Title order={2}>{item.title}</Title>
                <Text c="dimmed">{item.description}</Text>
              </div>
              <Group>
                <Badge variant="light">{item.category_display}</Badge>
                <Badge variant="outline">{item.media_type_display}</Badge>
              </Group>
            </Group>

            {item.media_type === 'IMAGE' && item.file_url && <Image src={item.file_url} radius="md" fit="contain" mah={600} />}
            {item.media_type === 'VIDEO' && item.file_url && <video src={item.file_url} controls style={{ width: '100%', borderRadius: 8 }} />}
            {item.media_type === 'YOUTUBE' && item.youtube_embed_url && <iframe src={item.youtube_embed_url} style={{ width: '100%', height: 420, border: 0, borderRadius: 8 }} allowFullScreen />}
            {item.media_type === 'PDF' && item.file_url && (
              <Stack>
                <iframe src={item.file_url} style={{ width: '100%', height: 600, border: 0, borderRadius: 8 }} />
                <Button component="a" href={item.file_url} target="_blank" leftSection={<IconDownload size={16} />}>Abrir / Baixar PDF</Button>
              </Stack>
            )}

            {item.file_url && item.media_type !== 'PDF' && (
              <Button component="a" href={item.file_url} target="_blank" leftSection={<IconDownload size={16} />} variant="light">Baixar arquivo</Button>
            )}
          </Stack>
        </Paper>
      )}
    </Container>
  );
}
