import React from 'react';
import { Button, Group } from '@mantine/core';
import {
  IconCheck,
  IconCircleCheck,
  IconPencil,
  IconUpload,
} from '@tabler/icons-react';
import { useLanguage } from '../../i18n';

interface EditorActionBarProps {
  dirty: boolean;
  saving: boolean;
  publishing: boolean;
  isPublished: boolean;
  canPublish: boolean;
  onSave: () => void;
  onDiscard: () => void;
  onPublish: () => void;
}

/**
 * Barra única de ação do editor: estado das alterações à esquerda e ações à
 * direita ("Descartar", "Publicar escala" em rascunho e "Salvar alterações").
 */
export default function EditorActionBar({
  dirty,
  saving,
  publishing,
  isPublished,
  canPublish,
  onSave,
  onDiscard,
  onPublish,
}: EditorActionBarProps) {
  const { t } = useLanguage();

  return (
    <div
      className="sched-action-bar sched-editor-action-bar"
      data-testid="editor-action-bar"
    >
      <span className="sched-save-state" role="status">
        {dirty ? (
          <IconPencil size={15} aria-hidden="true" />
        ) : (
          <IconCircleCheck size={15} aria-hidden="true" />
        )}
        {dirty ? t.scheduling.unsavedStateLabel : t.scheduling.savedStateLabel}
      </span>
      <Group gap="sm" wrap="wrap">
        <Button
          variant="subtle"
          onClick={onDiscard}
          disabled={!dirty || saving}
          style={{ minHeight: 48 }}
        >
          {t.scheduling.discardAction}
        </Button>
        {!isPublished ? (
          <Button
            variant="light"
            onClick={onPublish}
            loading={saving || publishing}
            disabled={!canPublish}
            leftSection={<IconUpload size={18} aria-hidden="true" />}
            style={{ minHeight: 48 }}
          >
            {t.scheduling.publishScale}
          </Button>
        ) : null}
        <Button
          onClick={onSave}
          loading={saving}
          leftSection={<IconCheck size={18} aria-hidden="true" />}
          style={{ minHeight: 48 }}
        >
          {t.scheduling.saveChangesLabel}
        </Button>
      </Group>
    </div>
  );
}
