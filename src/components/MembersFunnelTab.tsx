import React, { useEffect, useMemo, useState } from 'react';
import {
  ActionIcon,
  Avatar,
  Badge,
  Box,
  Button,
  Card,
  Center,
  Flex,
  Group,
  Menu,
  Modal,
  Paper,
  Select,
  ScrollArea,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
  Tooltip,
  useMantineColorScheme,
} from '@mantine/core';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  IconBrandWhatsapp,
  IconDotsVertical,
  IconGripVertical,
  IconPencil,
  IconPhone,
  IconSearch,
  IconTrash,
  IconUserCheck,
  IconUserPlus,
  IconUsers,
  IconClockHour4,
} from '@tabler/icons-react';
import { accountsApi } from '../api/accounts';
import { useLanguage } from '../i18n';
import { useAuth, useRoleHelpers } from '../contexts/AuthContext';
import MemberFormModal from './MemberFormModal';
import SendWhatsAppModal from './SendWhatsAppModal';
import VisitorFormModal, { type VisitorFormValues } from './VisitorFormModal';
import { SkeletonKanbanBoard } from './LoadingSkeleton';
import {
  FUNNEL_STAGES,
  daysSinceLastContact,
  lifecycleCategoryHint,
} from '../utils/whatsapp';
import type {
  CardConfig,
  DiscipleOption,
  LifecycleStage,
  Member,
  MinistryArea,
} from '../types';
import type { MemberListParams } from '../api/accounts';
import type { ChurchContact } from '../hooks/useChurchCardConfig';
import { useFeedback } from '../hooks/useFeedback';

const STAGE_COLORS: Record<string, string> = {
  VISITOR: 'violet',
  INTEGRATION: 'blue',
  ACTIVE: 'green',
  ABSENT_CARE: 'orange',
  TRANSITION: 'gray',
  INACTIVE: 'red',
};

const FUNNEL_COLUMNS: string[] = [...FUNNEL_STAGES, 'INACTIVE'];

const MEMBER_STAGES: LifecycleStage[] = ['ACTIVE', 'ABSENT_CARE', 'TRANSITION'];

function isVisitorStage(stage: LifecycleStage | string): boolean {
  return stage === 'VISITOR' || stage === 'INTEGRATION';
}

function isMemberStage(stage: LifecycleStage | string): boolean {
  return MEMBER_STAGES.includes(stage as LifecycleStage);
}

function isAllowedTransition(source: string, target: string): boolean {
  if (source === target) return true;
  if (target === 'VISITOR') {
    // Visitantes podem voltar para a coluna Visitantes; membros não.
    return isVisitorStage(source);
  }
  if (source === 'INACTIVE') return true;
  if (isVisitorStage(source)) {
    // Visita → colunas de membro é tratado no drop (modal de promoção).
    return !isMemberStage(target);
  }
  return true;
}

interface MembersFunnelTabProps {
  churchName?: string;
  churchCity?: string;
  cardConfig?: CardConfig;
  churchContact?: ChurchContact;
}

interface DragStartInfo {
  id: string;
  member: Member;
  stage: string;
  index: number;
}

function simpleDragId(memberId: number): string {
  return `member-${memberId}`;
}

function dragIdToMemberId(id: string): number | null {
  const match = /^member-(\d+)$/.exec(id);
  return match ? Number(match[1]) : null;
}

function SortableFunnelCard({
  member,
  stage,
  color,
  isVisitor,
  onWhatsApp,
  onRemindDiscipler,
  onEdit,
  onDelete,
  onPromote,
}: {
  member: Member;
  stage: string;
  color: string;
  isVisitor: boolean;
  onWhatsApp: (member: Member) => void;
  onRemindDiscipler?: (member: Member) => void;
  onEdit?: (member: Member) => void;
  onDelete?: (member: Member) => void;
  onPromote?: (member: Member) => void;
}) {
  const { t } = useLanguage();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: simpleDragId(member.id),
  });

  const days = daysSinceLastContact(member.last_contact_at);
  const contactLabel =
    days === null
      ? t.funnel.noContact
      : days === 0
        ? t.funnel.today
        : days === 1
          ? t.funnel.yesterday
          : t.funnel.daysSince.replace('{n}', String(days));

  // O sentinela da igreja representa "ninguém assumiu ainda", então um
  // responsável apontando para ele equivale a nenhum responsável.
  const unassigned = !member.discipler_name || member.discipler_is_sentinel === true;

  // O SLA só faz sentido nas etapas de acolhimento; membros já integrados
  // não geram sinal de espera.
  const showSla = isVisitor && member.sla_state !== null && member.sla_state !== undefined;
  const slaColor =
    member.sla_state === 'red' ? 'red' : member.sla_state === 'yellow' ? 'yellow' : 'green';
  const canRemind =
    isVisitor &&
    member.sla_state === 'red' &&
    !unassigned &&
    !!member.discipler &&
    !!member.discipler_name;
  const disciplerPhone = member.discipler_phone || '';
  const slaLabel = t.funnel.slaDays.replace('{n}', String(member.sla_days_waiting ?? 0));
  const slaBadge = showSla ? (
    <Tooltip
      label={t.funnel[`slaHint_${member.sla_state}` as 'slaHint_green']}
      openDelay={300}
    >
      <Badge
        size="xs"
        color={slaColor}
        variant="dot"
        radius="sm"
        leftSection={<IconClockHour4 size={10} />}
        style={{ flexShrink: 0 }}
        data-testid={`funnel-sla-${member.id}`}
      >
        {slaLabel}
      </Badge>
    </Tooltip>
  ) : null;

  return (
    <Paper
      ref={setNodeRef}
      withBorder
      radius="md"
      p="sm"
      shadow={isDragging ? 'md' : 'xs'}
      mb="xs"
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.4 : 1,
      }}
      data-testid={`funnel-card-${member.id}`}
    >
      <Group justify="space-between" align="flex-start" wrap="nowrap" gap="xs">
        <Group gap="xs" wrap="nowrap" style={{ flex: 1, minWidth: 0 }}>
          <BoxHandler {...attributes} {...listeners} />
          <Avatar
            src={member.photo || null}
            radius="xl"
            size="sm"
            styles={{
              image: {
                objectPosition: `${member.photo_position_x ?? 50}% ${member.photo_position_y ?? 50}%`,
              },
            }}
          >
            {member.name?.charAt(0)?.toUpperCase()}
          </Avatar>
          <Text size="sm" fw={600} lineClamp={1} style={{ minWidth: 0 }}>
            {member.name}
          </Text>
        </Group>
        <Group gap={4} wrap="nowrap" style={{ flexShrink: 0 }}>
          {canRemind && onRemindDiscipler ? (
            <>
              {disciplerPhone ? (
                <Tooltip label={t.funnel.remindDiscipler} openDelay={300}>
                  <ActionIcon
                    component="a"
                    href={`tel:${disciplerPhone}`}
                    variant="subtle"
                    color="blue"
                    size="sm"
                    aria-label={t.funnel.remindDiscipler}
                    data-testid={`funnel-call-discipler-${member.id}`}
                  >
                    <IconPhone size={16} />
                  </ActionIcon>
                </Tooltip>
              ) : null}
              <Tooltip label={t.funnel.remindDiscipler} openDelay={300}>
                <ActionIcon
                  variant="light"
                  color="green"
                  size="sm"
                  radius="xl"
                  onClick={() => onRemindDiscipler(member)}
                  data-testid={`funnel-remind-discipler-${member.id}`}
                >
                  <IconBrandWhatsapp size={14} />
                </ActionIcon>
              </Tooltip>
            </>
          ) : null}
          <Tooltip label={t.membersPage.sendWhatsApp}>
            <ActionIcon
              variant="subtle"
              color="teal"
              size="sm"
              onClick={() => onWhatsApp(member)}
              data-testid={`funnel-wa-${member.id}`}
            >
              <IconBrandWhatsapp size={16} />
            </ActionIcon>
          </Tooltip>
          {isVisitor && (onEdit || onDelete || onPromote) ? (
            <Menu shadow="md" width={200} position="bottom-end" withinPortal>
              <Menu.Target>
                <ActionIcon variant="subtle" size="sm" color="gray" data-testid={`funnel-menu-${member.id}`}>
                  <IconDotsVertical size={16} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                {stage === 'INTEGRATION' && onPromote ? (
                  <Menu.Item
                    leftSection={<IconUserPlus size={16} />}
                    onClick={() => onPromote(member)}
                    data-testid={`funnel-promote-${member.id}`}
                  >
                    {t.funnel.promote}
                  </Menu.Item>
                ) : null}
                {onEdit ? (
                  <Menu.Item
                    leftSection={<IconPencil size={16} />}
                    onClick={() => onEdit(member)}
                    data-testid={`funnel-edit-${member.id}`}
                  >
                    {t.common.edit}
                  </Menu.Item>
                ) : null}
                {onDelete ? (
                  <Menu.Item
                    leftSection={<IconTrash size={16} />}
                    color="red"
                    onClick={() => onDelete(member)}
                    data-testid={`funnel-delete-${member.id}`}
                  >
                    {t.common.delete}
                  </Menu.Item>
                ) : null}
              </Menu.Dropdown>
            </Menu>
          ) : null}
        </Group>
      </Group>
      <Stack gap={2} mt={6}>
        <Text size="xs" c="dimmed" truncate>
          {member.phone || '—'}
        </Text>
        <Group gap={4} wrap="nowrap">
          <Tooltip label={contactLabel} openDelay={300}>
            <Badge
              size="xs"
              color={color}
              variant="outline"
              radius="sm"
              style={{ flexShrink: 0 }}
              data-testid={`funnel-contact-${member.id}`}
            >
              {contactLabel}
            </Badge>
          </Tooltip>
          <Tooltip
            label={unassigned ? t.funnel.disciplerUnassignedHint : member.discipler_name}
            openDelay={300}
          >
            <Badge
              size="xs"
              color={unassigned ? 'red' : 'indigo'}
              variant="light"
              radius="sm"
              leftSection={<IconUserCheck size={10} />}
              tt="truncate"
              style={{ flexShrink: 1, minWidth: 0 }}
              data-testid={`funnel-discipler-${member.id}`}
            >
              {unassigned ? t.funnel.disciplerUnassigned : member.discipler_name}
            </Badge>
          </Tooltip>
          {slaBadge}
        </Group>
      </Stack>
    </Paper>
  );
}

function BoxHandler(props: React.HTMLAttributes<HTMLElement>) {
  return (
    <ThemeIcon size="sm" variant="subtle" color="gray" style={{ cursor: 'grab', touchAction: 'none' }} {...props}>
      <IconGripVertical size={14} />
    </ThemeIcon>
  );
}

function FunnelColumn({
  id,
  colorScheme,
  title,
  count,
  emptyLabel,
  headerContent,
  children,
  onMouseEnter,
  onMouseLeave,
  onFocusCapture,
  onBlurCapture,
}: {
  id: string;
  colorScheme: string;
  title: string;
  count: number;
  emptyLabel: string;
  headerContent?: React.ReactNode;
  children: React.ReactNode;
  onMouseEnter?: React.MouseEventHandler<HTMLDivElement>;
  onMouseLeave?: React.MouseEventHandler<HTMLDivElement>;
  onFocusCapture?: React.FocusEventHandler<HTMLDivElement>;
  onBlurCapture?: React.FocusEventHandler<HTMLDivElement>;
}) {
  const { setNodeRef } = useDroppable({ id });
  return (
    <Paper
      ref={setNodeRef}
      withBorder
      radius="md"
      p="sm"
      w={290}
      style={{
        flexShrink: 0,
        backgroundColor:
          colorScheme === 'dark'
            ? 'var(--mantine-color-dark-6)'
            : 'var(--mantine-color-gray-1)',
        minHeight: 180,
      }}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onFocusCapture={onFocusCapture}
      onBlurCapture={onBlurCapture}
    >
      <Group justify="space-between" mb={headerContent ? 6 : 'sm'}>
        <Text size="sm" fw={600} truncate>
          {title}
        </Text>
        <Badge color="gray" variant="light" size="sm" style={{ flexShrink: 0 }}>
          {count}
        </Badge>
      </Group>
      {headerContent ? <Box mb="sm">{headerContent}</Box> : null}
      {React.Children.count(children) === 0 ? (
        <Text size="xs" c="dimmed">
          {emptyLabel}
        </Text>
      ) : (
        <Stack gap={0}>
          {children}
        </Stack>
      )}
    </Paper>
  );
}

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function normalizePhone(value: string | null | undefined): string {
  return (value ?? '').replace(/\D/g, '');
}

export default function MembersFunnelTab({
  churchName = '',
  churchCity = '',
  cardConfig,
  churchContact,
}: MembersFunnelTabProps) {
  const { t } = useLanguage();
  const fb = useFeedback();
  const { colorScheme } = useMantineColorScheme();
  const { user } = useAuth();
  const { role } = useRoleHelpers(user);
  const isPlainMember = role === 'MEMBRO';
  const [boards, setBoards] = useState<Record<string, Member[]>>(() =>
    Object.fromEntries(FUNNEL_COLUMNS.map((s) => [s, [] as Member[]]))
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragStart, setDragStart] = useState<DragStartInfo | null>(null);
  const [activeSearch, setActiveSearch] = useState('');
  const [activeExpanded, setActiveExpanded] = useState(false);
  const [waMember, setWaMember] = useState<Member | null>(null);
  const [waReminder, setWaReminder] = useState<{
    member_id: number;
    name: string;
    phone: string;
  } | null>(null);

  const remindDiscipler = (m: Member) => {
    setWaReminder({
      member_id: m.discipler as number,
      name: m.discipler_name || '',
      phone: m.discipler_phone || '',
    });
  };
  const [areas, setAreas] = useState<MinistryArea[]>([]);
  const [visitorForm, setVisitorForm] = useState<{ opened: boolean; visitor: Member | null }>({
    opened: false,
    visitor: null,
  });
  const [pendingPromotion, setPendingPromotion] = useState<{
    member: Member;
    memberStage: LifecycleStage;
  } | null>(null);
  const [toDelete, setToDelete] = useState<Member | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [disciplers, setDisciplers] = useState<DiscipleOption[]>([]);
  const [disciplerFilter, setDisciplerFilter] = useState('');

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const load = () => {
    setLoading(true);
    setError(false);
    // O quadro precisa de todas as etapas de uma vez, entǜo o recorte por
    // responsǭvel vai ao servidor e o agrupamento por etapa continua local.
    const params: MemberListParams =
      disciplerFilter === 'unassigned'
        ? { unassigned: '1' }
        : disciplerFilter
          ? { discipler: disciplerFilter }
          : {};
    // �?reas de atua��ǜo sǜo opcionais: papel MEMBRO enxerga s�� seus visitantes
    // e nǜo tem permissǜo nesse endpoint �?" o quadro nǜo pode ficar inutilizado.
    const areasRequest = isPlainMember
      ? Promise.resolve([] as MinistryArea[])
      : accountsApi.ministryAreas().catch(() => [] as MinistryArea[]);
    Promise.all([accountsApi.members(params), areasRequest])
      .then(([all, areasData]) => {
        setAreas(areasData);
        const next = Object.fromEntries(
          FUNNEL_COLUMNS.map((s) => [s, [] as Member[]]),
        ) as Record<string, Member[]>;
        for (const m of all) {
          if (m.status === 'INACTIVE') {
            next.INACTIVE.push(m);
            continue;
          }
          const stage = (m.lifecycle_stage || 'ACTIVE') as string;
          if (stage in next) next[stage].push(m);
        }
        setBoards(next);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  };

  const activeMembers = boards.ACTIVE ?? [];
  const filteredActiveMembers = useMemo(() => {
    const q = normalizeSearch(activeSearch);
    const qDigits = normalizePhone(activeSearch);
    if (!q) return activeMembers;
    return activeMembers.filter((m) => {
      const nameMatch = normalizeSearch(m.name).includes(q);
      const phoneMatch = qDigits.length > 0 && normalizePhone(m.phone).includes(qDigits);
      return nameMatch || phoneMatch;
    });
  }, [activeMembers, activeSearch]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disciplerFilter]);

  useEffect(() => {
    accountsApi
      .disciplers()
      .then(setDisciplers)
      .catch(() => setDisciplers([]));
  }, []);

  const findBoard = (id: string): string | null => {
    if (FUNNEL_COLUMNS.includes(id)) return id;
    const memberId = dragIdToMemberId(id);
    if (memberId === null) return null;
    const boardKey = FUNNEL_COLUMNS.find((s) => boards[s].some((m) => m.id === memberId));
    return boardKey ?? null;
  };

  const findMember = (id: number): Member | null => {
    for (const s of FUNNEL_COLUMNS) {
      const found = boards[s].find((m) => m.id === id);
      if (found) return found;
    }
    return null;
  };

  const activeDragActive = draggingId ? findBoard(draggingId) === 'ACTIVE' : false;

  const onDragStart = (event: DragStartEvent) => {
    const id = String(event.active.id);
    const memberId = dragIdToMemberId(id);
    const stage = findBoard(id);
    const index = stage ? boards[stage].findIndex((m) => m.id === memberId) : -1;
    const member = stage && memberId !== null ? boards[stage].find((m) => m.id === memberId) ?? null : null;
    setDraggingId(id);
    setDragStart(
      member && stage && index >= 0
        ? { id, member, stage, index }
        : null
    );
  };

  const onDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;
    const activeBoard = findBoard(String(active.id));
    const overBoard = findBoard(String(over.id));
    if (!activeBoard || !overBoard) return;

    const activeId = dragIdToMemberId(String(active.id));
    if (activeId === null) return;
    const moving = findMember(activeId);
    if (!moving) return;

    if (activeBoard === overBoard) {
      return;
    }
    if (!isAllowedTransition(activeBoard, overBoard)) {
      return;
    }

    setBoards((prev) => {
      const from = prev[activeBoard].filter((m) => m.id !== activeId);
      const overMemberId = dragIdToMemberId(String(over.id));
      const overIndex = overMemberId === null
        ? prev[overBoard].length
        : prev[overBoard].findIndex((m) => m.id === overMemberId);
      const to = [...prev[overBoard]];
      to.splice(overIndex >= 0 ? overIndex : to.length, 0, moving);
      return { ...prev, [activeBoard]: from, [overBoard]: to };
    });
  };

  const revertVisualMove = (index: number, sourceStage: string, member: Member) => {
    setBoards((prev) => {
      const clean = Object.fromEntries(
        FUNNEL_COLUMNS.map((s) => [s, prev[s].filter((m) => m.id !== member.id)]),
      ) as Record<string, Member[]>;
      const to = [...clean[sourceStage]];
      to.splice(Math.min(index, to.length), 0, member);
      return { ...clean, [sourceStage]: to };
    });
  };

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    const activeId = dragIdToMemberId(String(active.id));
    if (activeId === null) {
      setDraggingId(null);
      setDragStart(null);
      return;
    }
    const sourceStage = dragStart?.stage ?? (findBoard(String(active.id)) as string | null);
    const member = dragStart?.member ?? findMember(activeId);
    const overBoard = over ? (findBoard(String(over.id)) as string | null) : null;

    if (!sourceStage) {
      setDraggingId(null);
      setDragStart(null);
      return;
    }

    if (!overBoard || overBoard === sourceStage) {
      const overMemberId = over ? dragIdToMemberId(String(over.id)) : null;
      if (overMemberId !== null) {
        const oldIndex = boards[sourceStage].findIndex((m) => m.id === activeId);
        const newIndex = boards[sourceStage].findIndex((m) => m.id === overMemberId);
        if (oldIndex !== newIndex && newIndex >= 0 && oldIndex >= 0) {
          setBoards((prev) => ({
            ...prev,
            [sourceStage]: arrayMove(prev[sourceStage], oldIndex, newIndex),
          }));
        }
      }
      setDraggingId(null);
      setDragStart(null);
      return;
    }

    if (member && isVisitorStage(sourceStage) && isMemberStage(overBoard)) {
      // Visitante → membro: abre o cadastro de membro pré-preenchido.
      if (dragStart) revertVisualMove(dragStart.index, sourceStage, member);
      setPendingPromotion({ member, memberStage: overBoard as LifecycleStage });
    } else if (member && isAllowedTransition(sourceStage, overBoard)) {
      applyMove(member, overBoard);
    } else {
      if (dragStart && member) revertVisualMove(dragStart.index, sourceStage, member);
      fb.error(t.funnel.moveError);
    }

    setDraggingId(null);
    setDragStart(null);
  };

  const applyMove = (member: Member, targetStage: string) => {
    const requests: Promise<unknown>[] = [];
    let nextStatus: Member['status'] = member.status;
    let nextStage: string = targetStage;

    if (targetStage === 'INACTIVE') {
      if (member.status !== 'INACTIVE') {
        requests.push(accountsApi.updateMember(member.id, { status: 'INACTIVE' }));
        nextStatus = 'INACTIVE';
      }
      nextStage = member.lifecycle_stage || 'ACTIVE';
    } else {
      requests.push(accountsApi.setMemberStage(member.id, targetStage as LifecycleStage));
      if (member.status === 'INACTIVE') {
        requests.push(accountsApi.updateMember(member.id, { status: 'ACTIVE' }));
        nextStatus = 'ACTIVE';
      }
      nextStage = targetStage;
    }

    Promise.all(requests)
      .then(() => {
        removeMemberFromBoards(member.id);
        setBoards((prev) => ({
          ...prev,
          [targetStage]: [
            ...prev[targetStage],
            { ...member, lifecycle_stage: nextStage as LifecycleStage, status: nextStatus },
          ],
        }));
        fb.success(t.funnel.moved);
      })
      .catch(() => {
        fb.error(t.funnel.moveError);
        load();
      });
  };

  const replaceMemberInBoards = (updated: Member) => {
    setBoards((prev) => {
      const next = { ...prev };
      for (const s of FUNNEL_COLUMNS) {
        next[s] = next[s].map((m) => (m.id === updated.id ? updated : m));
      }
      return next;
    });
  };

  const removeMemberFromBoards = (id: number) => {
    setBoards((prev) => {
      const next = { ...prev };
      for (const s of FUNNEL_COLUMNS) {
        next[s] = next[s].filter((m) => m.id !== id);
      }
      return next;
    });
  };

  const openCreateVisitor = () => setVisitorForm({ opened: true, visitor: null });

  const openEditVisitor = (m: Member) => setVisitorForm({ opened: true, visitor: m });

  const handleVisitorSave = async (
    payload: VisitorFormValues,
    isEdit: boolean,
  ): Promise<Member> => {
    if (isEdit && visitorForm.visitor) {
      const saved = await accountsApi.updateMember(visitorForm.visitor.id, payload);
      replaceMemberInBoards(saved);
      fb.success(t.funnel.visitorSaved);
      return saved;
    }
    const created = await accountsApi.createMember({
      ...payload,
      lifecycle_stage: 'VISITOR',
    });
    setBoards((prev) => ({
      ...prev,
      VISITOR: [...prev.VISITOR, { ...created, lifecycle_stage: 'VISITOR' }],
    }));
    fb.success(t.funnel.visitorSaved);
    return created;
  };

  const openPromote = (m: Member) => {
    setPendingPromotion({ member: m, memberStage: 'ACTIVE' });
  };

  const handlePromote = async (payload: Record<string, unknown>, _isEdit: boolean): Promise<Member> => {
    if (!pendingPromotion) throw new Error('No pending promotion');
    const saved = await accountsApi.updateMember(pendingPromotion.member.id, payload);
    const res = await accountsApi.setMemberStage(saved.id, pendingPromotion.memberStage);
    removeMemberFromBoards(saved.id);
    setBoards((prev) => ({
      ...prev,
      [pendingPromotion.memberStage]: [
        ...prev[pendingPromotion.memberStage],
        { ...saved, lifecycle_stage: res.lifecycle_stage as LifecycleStage },
      ],
    }));
    fb.success(t.funnel.promoted);
    return saved;
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await accountsApi.deleteMember(toDelete.id);
      removeMemberFromBoards(toDelete.id);
      fb.success(t.funnel.visitorDeleted);
      setToDelete(null);
    } catch (err) {
      fb.fromError(err, t.common.toast.deleteFailed);
    } finally {
      setDeleting(false);
    }
  };

  const handleContactSent = (memberId: number) => {
    setBoards((prev) => {
      const next = { ...prev };
      for (const s of FUNNEL_COLUMNS) {
        next[s] = next[s].map((m) =>
          m.id === memberId ? { ...m, last_contact_at: new Date().toISOString() } : m
        );
      }
      return next;
    });
  };

  const draggingMember = useMemo(() => {
    const activeBoard = draggingId ? findBoard(draggingId) : null;
    const memberId = draggingId ? dragIdToMemberId(draggingId) : null;
    if (!activeBoard || memberId === null) return null;
    return boards[activeBoard].find((m) => m.id === memberId) ?? null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draggingId, boards]);

    if (loading) {
      return (
        <SkeletonKanbanBoard columns={FUNNEL_COLUMNS.length} cardsPerColumn={3} />
      );
    }

  if (error) {
    return (
      <Center py="xl">
        <Stack align="center" gap="sm">
          <Text c="dimmed">{t.funnel.loadError}</Text>
          <Button variant="light" onClick={load}>
            {t.funnel.retry}
          </Button>
        </Stack>
      </Center>
    );
  }

  const total = FUNNEL_COLUMNS.reduce((acc, s) => acc + boards[s].length, 0);

  return (
    <>
        <Group justify="space-between" mb="sm">
          <Group gap="sm">
            <Text size="sm" c="dimmed">
              {t.funnel.subtitle.replace('{total}', String(total))}
            </Text>
            <Select
              size="xs"
              w={230}
              searchable
              clearable
              value={disciplerFilter || null}
              onChange={(value) => setDisciplerFilter(value ?? '')}
              placeholder={t.funnel.disciplerFilterPlaceholder}
              data={[
                { value: 'me', label: t.funnel.myVisitorsOnly },
                { value: 'unassigned', label: t.funnel.disciplerUnassigned },
                ...disciplers.map((d) => ({ value: String(d.id), label: d.name })),
              ]}
              styles={{ input: { paddingLeft: 30 } }}
              leftSection={<IconUserCheck size={14} />}
              data-testid="funnel-discipler-filter"
            />
            <Button
              variant="light"
              color="violet"
              leftSection={<IconUserPlus size={16} />}
              onClick={openCreateVisitor}
              data-testid="funnel-add-visitor"
            >
              {t.funnel.addVisitor}
            </Button>
          </Group>
        <Badge variant="light" size="lg">
          <Group gap={6} wrap="nowrap">
            <IconUsers size={14} />
            {total}
          </Group>
        </Badge>
      </Group>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={() => {
          setDraggingId(null);
          setDragStart(null);
        }}
      >
        <ScrollArea scrollbars="x" pb="md" type="never">
          <Flex gap="md" align="flex-start">
            {FUNNEL_COLUMNS.map((stage) => {
              const stageMembers = boards[stage];
              const isActiveStage = stage === 'ACTIVE';
              const visibleMembers = isActiveStage ? filteredActiveMembers : stageMembers;
              const isStacked = isActiveStage && !activeSearch && visibleMembers.length > 1;
              const isExpanded = isActiveStage && (activeExpanded || activeDragActive || !!activeSearch);
              const emptyLabel = isActiveStage && activeSearch
                ? t.funnel.searchNoResults
                : isVisitorStage(stage)
                  ? t.funnel.visitorEmpty
                  : t.funnel.empty;
              return (
                <SortableContext
                  key={stage}
                  items={visibleMembers.map((m) => simpleDragId(m.id))}
                  strategy={verticalListSortingStrategy}
                >
                  <FunnelColumn
                    id={stage}
                    colorScheme={colorScheme}
                    title={t.funnel[stageToKey(stage)]}
                    count={stageMembers.length}
                    emptyLabel={emptyLabel}
                    headerContent={isActiveStage ? (
                      <TextInput
                        size="xs"
                        placeholder={t.funnel.searchActivePlaceholder}
                        value={activeSearch}
                        onChange={(e) => setActiveSearch(e.currentTarget.value)}
                        leftSection={<IconSearch size={14} />}
                        data-testid="funnel-active-search"
                      />
                    ) : undefined}
                    onMouseEnter={isActiveStage ? () => setActiveExpanded(true) : undefined}
                    onMouseLeave={isActiveStage ? () => setActiveExpanded(false) : undefined}
                    onFocusCapture={isActiveStage ? () => setActiveExpanded(true) : undefined}
                    onBlurCapture={isActiveStage ? (e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                        setActiveExpanded(false);
                      }
                    } : undefined}
                  >
                    {visibleMembers.length === 0 ? (
                      <Text size="xs" c="dimmed">
                        {emptyLabel}
                      </Text>
                    ) : visibleMembers.map((member, index) => {
                      const stacked = isStacked && !isExpanded;
                      return (
                        <Box
                          key={member.id}
                          style={{
                            marginTop: stacked && index > 0 ? -58 : 0,
                            position: 'relative',
                            zIndex: stacked ? visibleMembers.length - index : index + 1,
                            transition: 'margin-top 160ms ease, transform 160ms ease',
                          }}
                        >
                          <SortableFunnelCard
                            member={member}
                            stage={stage}
                            color={STAGE_COLORS[stage]}
                            isVisitor={isVisitorStage(stage)}
                            onWhatsApp={(m) => setWaMember(m)}
                            onRemindDiscipler={remindDiscipler}
                            onEdit={isVisitorStage(stage) ? openEditVisitor : undefined}
                            onDelete={isVisitorStage(stage) ? (m) => setToDelete(m) : undefined}
                            onPromote={isVisitorStage(stage) ? openPromote : undefined}
                          />
                        </Box>
                      );
                    })}
                  </FunnelColumn>
                </SortableContext>
              );
            })}
          </Flex>
        </ScrollArea>
        <DragOverlay>
          {draggingMember ? (
            <Card withBorder radius="md" p="xs" shadow="lg">
              <Group gap="xs" wrap="nowrap">
                <Avatar
                  src={draggingMember.photo || null}
                  radius="xl"
                  size="md"
                  styles={{
                    image: {
                      objectPosition: `${draggingMember.photo_position_x ?? 50}% ${draggingMember.photo_position_y ?? 50}%`,
                    },
                  }}
                />
                <Text size="sm" fw={600}>
                  {draggingMember.name}
                </Text>
              </Group>
            </Card>
          ) : null}
        </DragOverlay>
      </DndContext>

      <VisitorFormModal
        opened={visitorForm.opened}
        onClose={() => setVisitorForm({ opened: false, visitor: null })}
        visitor={visitorForm.visitor}
        onSave={handleVisitorSave}
      />

      <MemberFormModal
        opened={!!pendingPromotion}
        onClose={() => setPendingPromotion(null)}
        member={pendingPromotion?.member ?? null}
        areas={areas}
        churchName={churchName}
        cardConfig={cardConfig}
        churchContact={churchContact}
        onSave={handlePromote}
      />

      <SendWhatsAppModal
        opened={!!waMember}
        onClose={() => setWaMember(null)}
        member={waMember}
        defaultCategory={
          waMember
            ? lifecycleCategoryHint(waMember.lifecycle_stage ?? 'ACTIVE')
            : undefined
        }
        churchName={churchName}
        churchCity={churchCity}
        onSent={handleContactSent}
      />

      <SendWhatsAppModal
        opened={!!waReminder}
        onClose={() => setWaReminder(null)}
        member={
          waReminder
            ? {
                id: waReminder.member_id,
                name: waReminder.name,
                phone: waReminder.phone,
              }
            : null
        }
        defaultCategory="DISCIPLER_REMINDER"
        churchName={churchName}
        churchCity={churchCity}
        onSent={() => setWaReminder(null)}
      />

      <Modal
        opened={!!toDelete}
        onClose={() => setToDelete(null)}
        title={t.funnel.deleteVisitorTitle}
        centered
      >
        <Stack>
          <Text size="sm">{t.funnel.deleteVisitorConfirm}</Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setToDelete(null)}>
              {t.common.cancel}
            </Button>
            <Button color="red" loading={deleting} onClick={handleDelete}>
              {t.common.delete}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}

function stageToKey(stage: string): keyof ReturnType<typeof funnelKeys> {
  switch (stage) {
    case 'VISITOR':
      return 'visitor';
    case 'INTEGRATION':
      return 'integration';
    case 'ACTIVE':
      return 'active';
    case 'ABSENT_CARE':
      return 'absentCare';
    case 'TRANSITION':
      return 'transition';
    case 'INACTIVE':
      return 'inactive';
    default:
      return 'active';
  }
}

type FunnelTranslation = {
  visitor: string;
  integration: string;
  active: string;
  absentCare: string;
  transition: string;
  inactive: string;
};

function funnelKeys(): FunnelTranslation {
  return {
    visitor: 'visitor',
    integration: 'integration',
    active: 'active',
    absentCare: 'absentCare',
    transition: 'transition',
    inactive: 'inactive',
  };
}