import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { Badge, Box, Container, Group, Paper, Select, SimpleGrid, Stack, Text, TextInput, Title } from '@mantine/core';
import { IconBook2, IconSearch } from '@tabler/icons-react';
import { useLanguage } from '../../i18n';
import { publicLibraryApi } from '../../api/library';
import type { LibraryPublicBook, LibraryPublicCatalogResponse } from '../../types';
import { ListPagination, useServerPagination } from '../../components/ListPagination';
import EmptyState from '../../components/EmptyState';

export default function PublicLibraryCatalogPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const hash = typeof router.query.hash === 'string' ? router.query.hash : '';
  const [data, setData] = useState<LibraryPublicCatalogResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [search, setSearch] = useState('');
  const [dbSearch, setDbSearch] = useState('');
  const [availability, setAvailability] = useState<string | null>('available');
  const { page, setPage, pageSize, changePageSize, total, setTotal, totalPages, rangeStart, rangeEnd } = useServerPagination();

  useEffect(() => { const h = window.setTimeout(() => { setDbSearch(search); setPage(1); }, 300); return () => window.clearTimeout(h); }, [search, setPage]);

  useEffect(() => {
    if (!hash) return;
    let active = true;
    setLoading(true);
    setError(false);
    publicLibraryApi.catalog(hash, { page, page_size: pageSize, search: dbSearch || undefined, availability: availability === 'all' ? undefined : availability || undefined, ordering: 'title' })
      .then((res) => { if (!active) return; setData(res); setTotal(res.count || 0); })
      .catch(() => { if (!active) return; setError(true); setData(null); setTotal(0); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [hash, page, pageSize, dbSearch, availability, setTotal]);

  const results = data?.results || [];

  return (
    <>
      <Head>
        <title>{data?.church_name ? `${t.library.publicCatalogTitle} - ${data.church_name}` : t.library.publicCatalogTitle}</title>
      </Head>
      <Box style={{ minHeight: '100vh', background: 'linear-gradient(180deg, #f8fafc 0%, #eef2ff 100%)' }} py="xl">
        <Container size="lg">
          <Paper radius="lg" p={{ base: 'md', sm: 'xl' }} withBorder shadow="sm">
            <Stack gap="lg">
              <Box>
                <Text size="sm" c="indigo" fw={700} tt="uppercase">{data?.church_name || ' '}</Text>
                <Title order={1} mt={4}>{t.library.publicCatalogTitle}</Title>
                <Text c="dimmed" mt={4}>{t.library.publicCatalogSubtitle}</Text>
              </Box>

              <Group align="end" wrap="wrap">
                <TextInput
                  label={t.library.publicSearch}
                  placeholder={t.library.publicSearch}
                  leftSection={<IconSearch size={16} />}
                  value={search}
                  onChange={(e) => setSearch(e.currentTarget.value)}
                  style={{ flex: 1, minWidth: 220 }}
                  data-testid="public-library-search"
                />
                <Select
                  label={t.library.availability}
                  value={availability}
                  onChange={(v) => { setAvailability(v); setPage(1); }}
                  data={[
                    { value: 'available', label: t.library.publicOnlyAvailable },
                    { value: 'all', label: t.library.all },
                  ]}
                  w={220}
                />
              </Group>

              {loading ? (
                <Text c="dimmed">{t.common.loading}</Text>
              ) : error ? (
                <Paper withBorder p="xl" radius="md"><Text ta="center">{t.library.publicUnavailable}</Text></Paper>
              ) : results.length === 0 ? (
                <EmptyState variant="panel" color="indigo" icon={<IconBook2 size={24} />} title={t.library.publicEmpty} />
              ) : (
                <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="md">
                  {results.map((book: LibraryPublicBook, idx: number) => (
                    <Paper key={`${book.call_number}-${idx}`} withBorder radius="md" p="md">
                      <Stack gap={6}>
                        <Group justify="space-between" align="flex-start" wrap="nowrap">
                                  <Text fw={700} lineClamp={2}>{book.title}</Text>
                                  <Badge size="sm" color={book.availability === 'available' ? 'green' : book.availability === 'loaned' ? 'orange' : 'gray'} variant="light">
                                    {book.availability === 'available' ? t.library.availabilityAvailable : book.availability === 'loaned' ? t.library.availabilityLoaned : t.library.availabilityUnavailable}
                          </Badge>
                        </Group>
                        <Text size="sm" c="dimmed" lineClamp={2}>{book.authors || '?'}</Text>
                        {book.call_number ? <Text size="xs"><b>{t.library.callNumber}:</b> {book.call_number}</Text> : null}
                        {book.shelf_label ? <Text size="xs"><b>{t.library.shelf}:</b> {book.shelf_label}</Text> : null}
                        {book.publisher ? <Text size="xs" c="dimmed">{book.publisher}{book.publication_year ? ` · ${book.publication_year}` : ''}</Text> : null}
                        {book.isbn_display ? <Text size="xs" c="dimmed">ISBN: {book.isbn_display}</Text> : null}
                      </Stack>
                    </Paper>
                  ))}
                </SimpleGrid>
              )}

              {!loading && !error && (
                <ListPagination page={page} onPageChange={setPage} pageSize={pageSize} onPageSizeChange={changePageSize} total={total} totalPages={totalPages} rangeStart={rangeStart} rangeEnd={rangeEnd} testId="public-library-pagination" />
              )}
            </Stack>
          </Paper>
        </Container>
      </Box>
    </>
  );
}
