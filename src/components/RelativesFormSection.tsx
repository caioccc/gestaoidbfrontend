import { ActionIcon, Button, Checkbox, Grid, Group, Paper, SegmentedControl, Select, Stack, Text, TextInput } from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { IconPlus, IconTrash } from '@tabler/icons-react';
import EmptyState from './EmptyState';
import MaskedTextInput from './MaskedTextInput';
import { useLanguage } from '../i18n';
import type { Kinship } from '../types';

/** Valor de um parente no formulário. Espelha `RelativeForm` nos dois
 *  formularios que consomem esta seção (modal da secretaria e formulário
 *  público), por isso o tipo vive aqui. */
export interface RelativeFormValue {
  name: string;
  kinship: Kinship | '';
  birth_date: Date | null;
  phone: string;
  is_guardian?: boolean;
  linked_member?: number | null;
  /** Modo exclusivo do cadastro staff: manual ou vinculado a membro existente. */
  mode?: 'MANUAL' | 'LINKED';
  /** Escolha explícita quando o parentesco é FILHO: o outro lado é PAI ou MAE. */
  reciprocal_kinship?: 'PAI' | 'MAE' | null;
}

export interface LinkedMemberOption {
  value: string;
  label: string;
  name: string;
  birth_date: Date | null;
  phone: string;
}

interface RelativesFormSectionProps {
  relatives: RelativeFormValue[];
  /**
   * Mensagens de erro indexadas por posição, ex.: `relatives.0.name`.
   * O tipo do `useForm` do Mantine aceita `ReactNode`, então o mapa é tipado
   * como `ReactNode` para repassar direto ao `error` dos inputs.
   */
  errors: Record<string, React.ReactNode>;
  kinshipOptions: { value: string; label: string }[];
  locale: string;
  /** Aplica em `TextInput`, `Select` e no botão de remover. */
  readOnly?: boolean;
  /** Exibe o marcador de responsável legal; usado no cadastro staff de menor. */
  showGuardian?: boolean;
  /**
   * Opções de membros já cadastrados. Presentes apenas no cadastro staff;
   * o formulário público nunca recebe esta lista (proteção de dados).
   */
  linkedMemberOptions?: LinkedMemberOption[];
  onAdd: () => void;
  onRemove: (index: number) => void;
  onChange: <K extends keyof RelativeFormValue>(
    index: number,
    field: K,
    value: RelativeFormValue[K],
  ) => void;
  /** Prefixo dos `data-testid`, para não colidir entre os dois formulários. */
  testIdPrefix: string;
}

/**
 * Seção "Parentes" do cadastro de membros.
 *
 * Cada parente é um `Paper` próprio: no desktop os quatro campos ficam numa
 * linha só, mas no mobile empilham em uma grade de 2 colunas. Antes eles
 * compartilhavam um `Group` com `wrap="nowrap"` e `flex` proporcional, o que
 * espremia os inputs a ponto de cortar os rótulos e dificultar o toque.
 *
 * No cadastro staff, cada parente pode ser informado manualmente ou vinculado
 * a um membro existente. O modo vinculado é o padrão e exibe apenas a busca
 * de membro e o parentesco; nome, nascimento e telefone ficam ocultos porque
 * são derivados do membro escolhido. A escolha Pai/Mãe aparece quando o
 * vínculo é Filho(a).
 */
export default function RelativesFormSection({
  relatives,
  errors,
  kinshipOptions,
  locale,
  readOnly = false,
  showGuardian = false,
  linkedMemberOptions,
  onAdd,
  onRemove,
  onChange,
  testIdPrefix,
}: RelativesFormSectionProps) {
  const { t } = useLanguage();
  const hasLinkedOptions = Boolean(linkedMemberOptions?.length);

  const relativeMode = (relative: RelativeFormValue): 'MANUAL' | 'LINKED' =>
    relative.mode ?? (relative.linked_member ? 'LINKED' : 'MANUAL');

  const changeMode = (index: number, value: string) => {
    const mode = value === 'LINKED' ? 'LINKED' : 'MANUAL';
    onChange(index, 'mode', mode);
    onChange(index, 'reciprocal_kinship', null);
    if (mode === 'MANUAL') {
      onChange(index, 'linked_member', null);
      return;
    }
    onChange(index, 'linked_member', null);
    onChange(index, 'name', '');
    onChange(index, 'birth_date', null);
    onChange(index, 'phone', '');
  };

  const changeLinkedMember = (index: number, value: string | null) => {
    const option = linkedMemberOptions?.find((item) => item.value === value);
    onChange(index, 'linked_member', value ? Number(value) : null);
    onChange(index, 'name', option?.name ?? '');
    onChange(index, 'birth_date', option?.birth_date ?? null);
    onChange(index, 'phone', option?.phone ?? '');
    onChange(index, 'reciprocal_kinship', null);
  };

  return (
    <Stack gap="xs">
      <Group justify="space-between">
        <Text fw={600} size="sm">
          {t.membersPage.relatives}
        </Text>
        {!readOnly && (
          <Button
            size="xs"
            variant="light"
            leftSection={<IconPlus size={14} />}
            onClick={onAdd}
            data-testid={`${testIdPrefix}-add-relative`}
          >
            {t.membersPage.addRelative}
          </Button>
        )}
      </Group>

      {relatives.length === 0 ? (
        // Borda pontilhada para o estado vazio não competir com os cards reais.
        <EmptyState variant="inline" title={t.membersPage.relativesEmpty} />
      ) : (
        <Stack gap="sm">
          {relatives.map((r, i) => {
            const mode = relativeMode(r);
            const isLinked = hasLinkedOptions && mode === 'LINKED';
            const kinshipField = (
              <Select
                label={t.membersPage.relativeKinship}
                placeholder={t.membersPage.relativeKinship}
                data={kinshipOptions}
                disabled={readOnly}
                required={isLinked}
                error={errors[`relatives.${i}.kinship`]}
                value={r.kinship}
                onChange={(v) =>
                  onChange(i, 'kinship', (v as Kinship) || ('' as Kinship | ''))
                }
                data-testid={`${testIdPrefix}-relative-kinship-${i}`}
              />
            );
            const removeAction = !readOnly ? (
              <ActionIcon
                color="red"
                variant="light"
                onClick={() => onRemove(i)}
                data-testid={`${testIdPrefix}-remove-relative-${i}`}
                aria-label={t.membersPage.removeRelative}
              >
                <IconTrash size={16} />
              </ActionIcon>
            ) : null;
            return (
              <Paper key={i} withBorder p="md" radius="md" data-testid={`${testIdPrefix}-relative-${i}`}>
                <Text size="xs" c="dimmed" mb="xs">
                  {t.membersPage.relativeItemLabel.replace('{n}', String(i + 1))}
                </Text>
                {hasLinkedOptions && (
                  <SegmentedControl
                    fullWidth
                    size="xs"
                    mb="sm"
                    value={mode}
                    onChange={(value) => changeMode(i, value)}
                    disabled={readOnly}
                    data={[
                      { value: 'LINKED', label: t.membersPage.relativeModeLinked },
                      { value: 'MANUAL', label: t.membersPage.relativeModeManual },
                    ]}
                    data-testid={`${testIdPrefix}-relative-mode-${i}`}
                  />
                )}
                {isLinked && linkedMemberOptions && (
                  <Grid align="flex-end" gap="xs" mb={4}>
                    <Grid.Col span={{ base: 12, md: 9 }}>
                      <Select
                        label={t.membersPage.relativeLinkedMember}
                        placeholder={t.membersPage.relativeLinkedMemberPlaceholder}
                        data={linkedMemberOptions}
                        searchable
                        required
                        clearable
                        disabled={readOnly}
                        value={r.linked_member ? String(r.linked_member) : null}
                        onChange={(value) => changeLinkedMember(i, value)}
                        error={errors[`relatives.${i}.linked_member`]}
                        data-testid={`${testIdPrefix}-relative-linked-member-${i}`}
                      />
                    </Grid.Col>
                    <Grid.Col span={{ base: 9, md: 2 }}>
                      {kinshipField}
                    </Grid.Col>
                    <Grid.Col span={{ base: 3, md: 1 }} style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      {removeAction}
                    </Grid.Col>
                  </Grid>
                )}
                {isLinked && (
                  <Text size="xs" c="dimmed" mb="sm">
                    {t.membersPage.relativeLinkedMemberHint}
                  </Text>
                )}
                {/* `gap` (não `gutter`): Mantine v9 renomeou a prop. */}
                {!isLinked && (
                  <Grid align="flex-end" gap="xs">
                    <Grid.Col span={{ base: 12, md: 4 }}>
                      <TextInput
                        label={t.membersPage.relativeName}
                        readOnly={readOnly}
                        error={errors[`relatives.${i}.name`]}
                        value={r.name}
                        onChange={(e) => onChange(i, 'name', e.currentTarget.value)}
                        data-testid={`${testIdPrefix}-relative-name-${i}`}
                      />
                    </Grid.Col>
                    <Grid.Col span={{ base: 6, md: 3 }}>
                      {kinshipField}
                    </Grid.Col>
                    <Grid.Col span={{ base: 6, md: 2 }}>
                      <DateInput
                        label={t.membersPage.birthDate}
                        locale={locale}
                        valueFormat="DD/MM/YYYY"
                        clearable={!readOnly}
                        readOnly={readOnly}
                        value={r.birth_date}
                        onChange={(value) =>
                          onChange(i, 'birth_date', value as Date | null)
                        }
                        data-testid={`${testIdPrefix}-relative-birth-${i}`}
                      />
                    </Grid.Col>
                    <Grid.Col span={{ base: 9, md: 2 }}>
                      <MaskedTextInput
                        label={t.membersPage.phone}
                        mask="(00) 00000-0000"
                        readOnly={readOnly}
                        value={r.phone}
                        onAccept={(value: string) => onChange(i, 'phone', value)}
                        data-testid={`${testIdPrefix}-relative-phone-${i}`}
                      />
                    </Grid.Col>
                    <Grid.Col span={{ base: 3, md: 1 }} style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      {removeAction}
                    </Grid.Col>
                  </Grid>
                )}
                {isLinked && r.kinship === 'FILHO' && (
                  <Select
                    mt="sm"
                    label={t.membersPage.relativeReciprocalKinship}
                    description={t.membersPage.relativeReciprocalKinshipHint.replace(
                      '{name}',
                      r.name || t.membersPage.relativeLinkedMember,
                    )}
                    data={[
                      { value: 'PAI', label: t.membersPage.kinshipFather },
                      { value: 'MAE', label: t.membersPage.kinshipMother },
                    ]}
                    value={r.reciprocal_kinship || null}
                    onChange={(value) =>
                      onChange(
                        i,
                        'reciprocal_kinship',
                        (value as 'PAI' | 'MAE') || null
                      )
                    }
                    disabled={readOnly}
                    required
                    error={errors[`relatives.${i}.reciprocal_kinship`]}
                    data-testid={`${testIdPrefix}-relative-reciprocal-kinship-${i}`}
                  />
                )}
                {showGuardian && (
                  <Checkbox
                    mt="sm"
                    label={t.membersPage.relativeGuardian}
                    description={t.membersPage.relativeGuardianHint}
                    checked={Boolean(r.is_guardian)}
                    disabled={readOnly}
                    onChange={(event) =>
                      onChange(i, 'is_guardian', event.currentTarget.checked)
                    }
                    data-testid={`${testIdPrefix}-relative-guardian-${i}`}
                  />
                )}
              </Paper>
            );
          })}
        </Stack>
      )}
    </Stack>
  );
}
