import React, { useRef, useState } from 'react';
import { Button, Group, Modal, SegmentedControl, Stack, Switch, Text } from '@mantine/core';
import {
  IconFileExport,
  IconFileZip,
  IconGridDots,
  IconPrinter,
} from '@tabler/icons-react';
import {
  MemberCardBack,
  MemberCardFront,
  MemberCardPair,
} from './MemberCard';
import { useLanguage } from '../i18n';
import type { CardConfig, Member } from '../types';
import type { ChurchContact } from '../hooks/useChurchCardConfig';
import { useFeedback } from '../hooks/useFeedback';
import {
  exportMemberCardFacesGridPdf,
  exportMemberCardFrontsGridSingleBackPdf,
  exportMemberCardFrontsSingleBackPdf,
  exportMemberCardImagesZip,
  exportMemberCardPairsPdf,
  printMemberCardFrontsSingleBack,
  printMemberCards,
} from '../utils/memberCard';

interface MemberCardBatchModalProps {
  opened: boolean;
  onClose: () => void;
  members: Member[];
  churchName: string;
  config?: CardConfig;
  churchContact?: ChurchContact;
  logoUrl?: string | null;
}

type BatchMode = 'pairs' | 'fronts_single_back';

export default function MemberCardBatchModal({
  opened,
  onClose,
  members,
  churchName,
  config,
  churchContact,
  logoUrl,
}: MemberCardBatchModalProps) {
  const { t } = useLanguage();
  const fb = useFeedback();
  const [busy, setBusy] = useState<'one' | 'grid' | 'print' | 'zip' | null>(null);
  const [mode, setMode] = useState<BatchMode>('pairs');
  const [rectangular, setRectangular] = useState(false);
  const pairCells = useRef(new Map<number, HTMLDivElement>());
  const frontCells = useRef(new Map<number, HTMLDivElement>());
  const backCell = useRef<HTMLDivElement | null>(null);

  const pairRef = (id: number) => (el: HTMLDivElement | null) => {
    if (el) pairCells.current.set(id, el);
    else pairCells.current.delete(id);
  };
  const frontRef = (id: number) => (el: HTMLDivElement | null) => {
    if (el) frontCells.current.set(id, el);
    else frontCells.current.delete(id);
  };

  const fileName = () =>
    `carteirinhas_lote_${new Date().toISOString().slice(0, 10)}`;

  const run = async (
    kind: 'one' | 'grid' | 'print' | 'zip',
    fn: () => Promise<void>
  ) => {
    setBusy(kind);
    try {
      await fn();
    } catch (err) {
      fb.fromError(err, t.common.toast.downloadFailed);
    } finally {
      setBusy(null);
    }
  };

  const collectFronts = () =>
    members.map((m) => frontCells.current.get(m.id) ?? null);
  const collectBacks = () => members.map(() => backCell.current);
  const collectZipItems = () =>
    members.map((m) => ({
      node: frontCells.current.get(m.id) ?? null,
      name: m.name,
      cardNumber: m.card_number,
      id: m.id,
    }));

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={t.cardBatch.title}
      centered
      size="md"
    >
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: -9999,
          opacity: 0,
          pointerEvents: 'none',
        }}
        aria-hidden
      >
        {members.map((m) => (
          <React.Fragment key={m.id}>
            <div ref={pairRef(m.id)}>
              <MemberCardPair
                member={m}
                churchName={churchName}
                config={config}
                churchContact={churchContact}
                logoUrl={logoUrl}
                rectangular={rectangular}
              />
            </div>
            <div ref={frontRef(m.id)}>
              <MemberCardFront
                member={m}
                churchName={churchName}
                config={config}
                qrHash={m.qr_hash}
                rectangular={rectangular}
              />
            </div>
          </React.Fragment>
        ))}
        <div ref={backCell}>
          <MemberCardBack
            member={(members[0] ?? ({} as Member))}
            churchName={churchName}
            config={config}
            churchContact={churchContact}
            logoUrl={logoUrl}
            rectangular={rectangular}
          />
        </div>
      </div>

      <Stack gap="md">
        <Text size="sm" c="dimmed">
          {t.cardBatch.countTitle} {members.length}
        </Text>
        <div>
          <Text size="xs" fw={500} mb={4}>
            {t.cardBatch.modeLabel}
          </Text>
          <SegmentedControl
            fullWidth
            value={mode}
            onChange={(value) => setMode(value as BatchMode)}
            data={[
              { value: 'pairs', label: t.cardBatch.modePairs },
              { value: 'fronts_single_back', label: t.cardBatch.modeFrontsSingleBack },
            ]}
            data-testid="batch-mode"
          />
        </div>
        <Switch
          label={t.memberCard.rectangular}
          description={t.memberCard.rectangularHint}
          checked={rectangular}
          onChange={(e) => setRectangular(e.currentTarget.checked)}
          data-testid="batch-rectangular"
        />
        <Group gap="xs">
          <Button
            leftSection={<IconFileExport size={16} />}
            loading={busy === 'one'}
            disabled={members.length === 0}
            onClick={() =>
              run('one', () =>
                mode === 'pairs'
                  ? exportMemberCardPairsPdf(collectFronts(), collectBacks(), fileName())
                  : exportMemberCardFrontsSingleBackPdf(
                      collectFronts(),
                      backCell.current,
                      fileName()
                    )
              )
            }
            data-testid="batch-pdf-one"
          >
            {t.cardBatch.onePerPage}
          </Button>
          <Button
            variant="default"
            leftSection={<IconGridDots size={16} />}
            loading={busy === 'grid'}
            disabled={members.length === 0}
            onClick={() =>
              run('grid', () =>
                mode === 'pairs'
                  ? exportMemberCardFacesGridPdf(collectFronts(), collectBacks(), fileName())
                  : exportMemberCardFrontsGridSingleBackPdf(
                      collectFronts(),
                      backCell.current,
                      fileName()
                    )
              )
            }
            data-testid="batch-pdf-grid"
          >
            {t.cardBatch.grid}
          </Button>
          <Button
            variant="default"
            leftSection={<IconPrinter size={16} />}
            loading={busy === 'print'}
            disabled={members.length === 0}
            onClick={() =>
              run('print', () =>
                mode === 'pairs'
                  ? printMemberCards(collectFronts(), collectBacks(), t.cardBatch.title)
                  : printMemberCardFrontsSingleBack(
                      collectFronts(),
                      backCell.current,
                      t.cardBatch.title
                    )
              )
            }
            data-testid="batch-print"
          >
            {t.cardBatch.print}
          </Button>
          <Button
            variant="default"
            leftSection={<IconFileZip size={16} />}
            loading={busy === 'zip'}
            disabled={members.length === 0}
            onClick={() =>
              run('zip', () =>
                exportMemberCardImagesZip(collectZipItems(), backCell.current, fileName())
              )
            }
            data-testid="batch-zip"
          >
            {t.cardBatch.zipImages}
          </Button>
        </Group>
        {members.length === 0 && (
          <Text size="xs" c="dimmed">
            {t.cardBatch.empty}
          </Text>
        )}
      </Stack>
    </Modal>
  );
}