import React from 'react';
import { Anchor, Box, Button, Group, Stack, Text, ThemeIcon } from '@mantine/core';
import { IconAlertTriangle, IconCircleCheck } from '@tabler/icons-react';
import { useLanguage } from '../../i18n';

interface AttentionSummary {
  activities: number;
  attention: number;
  ready: number;
}

export interface AttentionBandItem {
  label: string;
  href?: string;
  targetId?: string;
}

interface AttentionBandProps {
  summary: AttentionSummary;
  attentionItems?: Array<string | AttentionBandItem>;
  onShowMore?: () => void;
}

/**
 * Faixa de atenção da visão mensal. Mostra no máximo três pendências
 * nomeadas e nunca usa "tudo pronto" como sinônimo de presença.
 */
export default function AttentionBand({
  summary,
  attentionItems = [],
  onShowMore,
}: AttentionBandProps) {
  const { t } = useLanguage();

  if (summary.activities === 0) {
    return null;
  }

  const hasAttention = summary.attention > 0;
  const title = hasAttention
    ? `${summary.attention} ${
        summary.attention === 1
          ? t.scheduling.attentionOne
          : t.scheduling.attentionMany
      }`
    : t.scheduling.attentionNothing;
  const items: AttentionBandItem[] = attentionItems.map((item) => (
    typeof item === 'string' ? { label: item } : item
  ));
  const namedItems = items.slice(0, 5);
  const remaining = Math.max(items.length - namedItems.length, 0);

  return (
    <Box
      role="status"
      aria-label={title}
      p="md"
      mb="md"
      style={{
        borderRadius: 'var(--mantine-radius-md)',
        borderLeft: `4px solid ${
          hasAttention
            ? 'var(--mantine-color-orange-6)'
            : 'var(--mantine-color-teal-6)'
        }`,
        backgroundColor: hasAttention
          ? 'var(--mantine-color-orange-light)'
          : 'var(--mantine-color-teal-light)',
      }}
    >
      <Group align="flex-start" gap="sm" wrap="nowrap">
        <ThemeIcon
          variant="light"
          color={hasAttention ? 'orange' : 'teal'}
          size={40}
          radius="xl"
          aria-hidden="true"
        >
          {hasAttention ? (
            <IconAlertTriangle size={22} />
          ) : (
            <IconCircleCheck size={22} />
          )}
        </ThemeIcon>
        <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
          <Text fw={600} size="sm">
            {title}
          </Text>
          {hasAttention ? (
            <>
              <Text size="xs" c="dimmed">
                {t.scheduling.attentionHint}
              </Text>
              {namedItems.length > 0 ? (
                <Box
                  component="ul"
                  aria-label={t.scheduling.attentionListLabel}
                  style={{
                    margin: '4px 0 0 0',
                    paddingLeft: 18,
                    display: 'grid',
                    gap: 2,
                  }}
                >
                  {namedItems.map((item, index) => (
                    <li key={`${item.label}-${index}`}>
                      {item.targetId || item.href ? (
                        <Anchor
                          href={item.href ?? `#${item.targetId}`}
                          size="xs"
                          onClick={(event) => {
                            if (!item.targetId) return;
                            const element = typeof document !== 'undefined'
                              ? document.getElementById(item.targetId)
                              : null;
                            if (
                              element
                              && typeof element.scrollIntoView === 'function'
                            ) {
                              event.preventDefault();
                              element.scrollIntoView({
                                behavior: 'smooth',
                                block: 'start',
                              });
                            } else if (!item.href) {
                              event.preventDefault();
                            }
                          }}
                          style={{
                            minHeight: 48,
                            display: 'inline-flex',
                            alignItems: 'center',
                          }}
                        >
                          {item.label}
                        </Anchor>
                      ) : (
                        <Text size="xs">{item.label}</Text>
                      )}
                    </li>
                  ))}
                </Box>
              ) : null}
              {remaining > 0 ? (
                onShowMore ? (
                  <Button
                    variant="subtle"
                    size="xs"
                    onClick={onShowMore}
                    style={{ minHeight: 48, alignSelf: 'flex-start' }}
                  >
                    {(remaining === 1
                      ? t.scheduling.attentionMoreOne
                      : t.scheduling.attentionMoreMany
                    ).replace('{count}', String(remaining))}
                  </Button>
                ) : (
                  <Text size="xs" c="dimmed">
                    {(remaining === 1
                      ? t.scheduling.attentionMoreOne
                      : t.scheduling.attentionMoreMany
                    ).replace('{count}', String(remaining))}
                  </Text>
                )
              ) : null}
            </>
          ) : (
            <Text size="xs" c="dimmed">
              {t.scheduling.attentionNothingDetail}
            </Text>
          )}
        </Stack>
      </Group>
    </Box>
  );
}
