// Fixtures 100% anonimizadas para testes do módulo de escalas.
// Nenhum nome, telefone, e-mail ou foto real de fiel.
import type {
  SchedulingActivity,
  SchedulingActivityDetail,
  SchedulingCandidates,
  SchedulingCollaborator,
  SchedulingDepartment,
  SchedulingDepartmentPosition,
  SchedulingExportPosition,
  SchedulingExportPreview,
  SchedulingOverview,
  SchedulingParticipation,
  SchedulingPositionDisplayState,
  SchedulingPositionPerson,
  SchedulingScale,
} from '../types/scheduling';

const POSITION_STATE_LABELS: Record<SchedulingPositionDisplayState, string> = {
  OPEN: 'vaga aberta',
  ASSIGNED: 'escalada',
  PENDING: 'aguardando confirmação',
  CONFIRMED: 'confirmada',
};

function confirmedPerson(name: string): SchedulingPositionPerson {
  return {
    name,
    status: 'CONFIRMED',
    status_label: 'Confirmada',
    display_state: 'CONFIRMED',
    display_state_label: POSITION_STATE_LABELS.CONFIRMED,
  };
}

function pendingPerson(name: string): SchedulingPositionPerson {
  return {
    name,
    status: 'PENDING',
    status_label: 'Aguardando confirmação',
    display_state: 'PENDING',
    display_state_label: POSITION_STATE_LABELS.PENDING,
  };
}

function positionFixture(
  id: number,
  functionName: string,
  state: SchedulingPositionDisplayState,
  people: SchedulingPositionPerson[],
  required = 1,
  team = '',
): SchedulingDepartmentPosition {
  return {
    id,
    function: functionName,
    team,
    required,
    filled: Math.min(people.length, required),
    state,
    state_label: POSITION_STATE_LABELS[state],
    people,
  };
}

function exportPositionFixture(
  departmentPosition: SchedulingDepartmentPosition,
  line: string,
  teamId: number | null = null,
): SchedulingExportPosition {
  return {
    id: departmentPosition.id,
    function: departmentPosition.function,
    team: departmentPosition.team,
    team_id: teamId,
    state: departmentPosition.state,
    state_label: departmentPosition.state_label,
    presentation_order: null,
    line,
    people: departmentPosition.people,
    open_count: Math.max(
      departmentPosition.required - departmentPosition.filled, 0,
    ),
  };
}

export const schedulingActivityFixture: SchedulingActivity = {
  id: 101,
  date: '2026-12-13',
  start_time: '18:30',
  end_time: '20:30',
  title: 'Culto da Noite Fictício',
  category: 'CULTO',
  requires_scale: true,
  status: 'READY',
  status_label: 'Escala completa',
  coverage: { required: 2, filled: 2, confirmed: 2, pending_confirmation: 0 },
  departments: [
    {
      id: 1,
      name: 'Mídia Fictícia',
      required: 2,
      filled: 2,
      confirmed: 2,
      pending_confirmation: 0,
      status: 'READY',
      status_label: 'Escala completa',
      attention_details: [],
      positions: [
        positionFixture(11, 'Fotografia', 'CONFIRMED', [
          confirmedPerson('Pessoa Fictícia 1'),
          confirmedPerson('Pessoa Fictícia 2'),
        ], 2, 'Câmera'),
      ],
    },
  ],
  service_roles: [
    {
      id: 1,
      name: 'Dirigente do culto',
      person: 'Departamento · Missões (Pessoa Fictícia 1)',
      target_type: 'DEPARTMENT',
      department_name: 'Missões',
      assigned_member_name: 'Pessoa Fictícia 1',
    },
    {
      id: 2,
      name: 'Preletor',
      person: 'Pessoa Visitante Fictícia',
      target_type: 'MANUAL',
      is_visitor: true,
      department_name: '',
      assigned_member_name: '',
      member_id: null,
      team_id: null,
      department_id: null,
      assigned_member_id: null,
      manual_name: 'Pessoa Visitante Fictícia',
    },
    {
      id: 3,
      name: 'Ofertório',
      person: 'Transmissão',
      target_type: 'TEAM',
      department_name: '',
      assigned_member_name: '',
      member_id: null,
      team_id: 3,
      department_id: null,
      assigned_member_id: null,
      manual_name: '',
    },
    {
      id: 4,
      name: 'Dirigente de mocidade',
      person: 'Departamento · Mocidade',
      target_type: 'DEPARTMENT',
      department_name: 'Mocidade',
      assigned_member_name: '',
    },
  ],
  attention: [],
  updated_at: '2026-12-10T21:00:00Z',
};

export const schedulingOverviewFixture: SchedulingOverview = {
  month: '2026-12',
  scope: { type: 'church', department: null },
  version: 3,
  updated_at: '2026-12-10T21:00:00Z',
  summary: { activities: 1, attention: 0, ready: 1 },
  activities: [schedulingActivityFixture],
};

export const schedulingDepartmentFixture: SchedulingDepartment = {
  id: 1,
  name: 'Mídia Fictícia',
  color: '#228be6',
  active: true,
  planning_period: 'FORTNIGHT',
  confirmation_required: true,
};

export const schedulingDepartmentListFixture: SchedulingDepartment[] = [
  {
    ...schedulingDepartmentFixture,
    teams_count: 2,
    collaborators_count: 5,
    can_manage: true,
  },
  {
    id: 4,
    name: 'Som Fictício',
    color: '#868e96',
    active: true,
    planning_period: 'MONTH',
    confirmation_required: true,
    teams_count: 1,
    collaborators_count: 3,
    can_manage: false,
  },
];

export const schedulingCollaboratorFixture: SchedulingCollaborator = {
  id: 7,
  department: 1,
  member: 42,
  name: 'Pessoa Fictícia',
  source: 'MEMBER',
  has_account: true,
  is_active: true,
  photo_url: null,
  functions: [{ function: 10, is_primary: true }],
};

export const schedulingDepartmentDetailFixture: SchedulingDepartment = {
  ...schedulingDepartmentFixture,
  can_manage: true,
  teams: [
    {
      id: 2,
      department: 1,
      name: 'Câmera',
      is_active: true,
      sort_order: 0,
    },
  ],
  functions: [
    {
      id: 10,
      department: 1,
      team: 2,
      name: 'Fotografia',
      is_active: true,
      sort_order: 0,
    },
    {
      id: 11,
      department: 1,
      team: null,
      name: 'Mesa de som',
      is_active: true,
      sort_order: 1,
    },
  ],
  collaborators: [schedulingCollaboratorFixture],
};

export const schedulingCandidatesFixture: SchedulingCandidates = {
  collaborators: [
    {
      id: 7,
      department: 1,
      member: 42,
      name: 'Pessoa Fictícia',
      source: 'MEMBER',
      has_account: true,
      is_active: true,
      photo_url: null,
      functions: [
        {
          function: 10,
          function_name: 'Fotografia',
          is_primary: true,
          is_active: true,
        },
      ],
    },
  ],
  directory: [
    {
      member_id: 43,
      name: 'Pessoa do Diretório',
      has_account: false,
      status: 'ACTIVE',
      already_linked: false,
    },
  ],
};

export const schedulingParticipationFixture: SchedulingParticipation = {
  id: 55,
  scale: 9,
  scale_section: 3,
  position: 4,
  collaborator: 7,
  collaborator_name: 'Pessoa Fictícia',
  collaborator_photo: null,
  function_name: 'Fotografia',
  status: 'PENDING',
  source: 'APP',
  confirmed_by: null,
  confirmed_at: null,
  notes: '',
};

export const schedulingPendingActivityFixture: SchedulingActivity = {
  id: 102,
  date: '2026-12-20',
  start_time: '09:00',
  end_time: '11:00',
  title: 'Culto da Manhã Fictício',
  category: 'CULTO',
  requires_scale: true,
  status: 'PENDING_CONFIRMATION',
  status_label: 'Aguardando confirmação',
  coverage: { required: 11, filled: 11, confirmed: 10, pending_confirmation: 1 },
  departments: [
    {
      id: 1,
      name: 'Mídia Fictícia',
      required: 3,
      filled: 3,
      confirmed: 2,
      pending_confirmation: 1,
      status: 'PENDING_CONFIRMATION',
      attention_details: ['Apoio — aguardando confirmação.'],
      positions: [
        positionFixture(21, 'Apoio', 'PENDING', [
          pendingPerson('Pessoa Fictícia 3'),
        ], 3),
      ],
    },
    {
      id: 2,
      name: 'Louvor Fictício',
      required: 4,
      filled: 4,
      confirmed: 4,
      pending_confirmation: 0,
      status: 'READY',
      status_label: 'Escala completa',
      attention_details: [],
      positions: [
        positionFixture(22, 'Vocal', 'CONFIRMED', [
          confirmedPerson('Pessoa Fictícia 4'),
        ], 4),
      ],
    },
    {
      id: 3,
      name: 'Som Fictício',
      required: 2,
      filled: 2,
      confirmed: 2,
      pending_confirmation: 0,
      status: 'READY',
      status_label: 'Escala completa',
      attention_details: [],
      positions: [
        positionFixture(23, 'Mesa', 'CONFIRMED', [
          confirmedPerson('Pessoa Fictícia 5'),
        ], 2),
      ],
    },
    {
      id: 4,
      name: 'Recepção Fictícia',
      required: 2,
      filled: 2,
      confirmed: 2,
      pending_confirmation: 0,
      status: 'READY',
      status_label: 'Escala completa',
      attention_details: [],
      positions: [
        positionFixture(24, 'Portaria', 'CONFIRMED', [
          confirmedPerson('Pessoa Fictícia 6'),
        ], 2),
      ],
    },
  ],
  attention: ['Mídia Fictícia: Apoio — aguardando confirmação.'],
  updated_at: '2026-12-10T21:00:00Z',
};

export const schedulingOrchestrationFixture: SchedulingActivity = {
  id: 105,
  date: '2026-12-21',
  start_time: '19:00',
  end_time: '21:00',
  title: 'Conferência Fictícia com Vários Departamentos',
  category: 'EVENTO',
  requires_scale: true,
  status: 'OPEN_SLOTS',
  status_label: 'Faltam pessoas',
  coverage: { required: 14, filled: 11, confirmed: 9, pending_confirmation: 2 },
  departments: [
    {
      id: 1,
      name: 'Mídia Fictícia',
      required: 4,
      filled: 3,
      confirmed: 3,
      pending_confirmation: 0,
      status: 'OPEN_SLOTS',
      attention_details: ['Transmissão — vaga aberta.'],
      positions: [
        positionFixture(31, 'Transmissão', 'OPEN', [], 4),
      ],
    },
    {
      id: 2,
      name: 'Louvor Fictício',
      required: 4,
      filled: 3,
      confirmed: 3,
      pending_confirmation: 0,
      status: 'OPEN_SLOTS',
      attention_details: ['Vocal — vaga aberta.'],
      positions: [
        positionFixture(32, 'Vocal', 'OPEN', [], 4),
      ],
    },
    {
      id: 3,
      name: 'Som Fictício',
      required: 2,
      filled: 2,
      confirmed: 1,
      pending_confirmation: 1,
      status: 'PENDING_CONFIRMATION',
      attention_details: ['Mesa — aguardando confirmação.'],
      positions: [
        positionFixture(33, 'Mesa', 'PENDING', [
          pendingPerson('Pessoa Fictícia 7'),
        ], 2),
      ],
    },
    {
      id: 4,
      name: 'Recepção Fictícia',
      required: 2,
      filled: 2,
      confirmed: 2,
      pending_confirmation: 0,
      status: 'READY',
      status_label: 'Escala completa',
      attention_details: [],
      positions: [
        positionFixture(34, 'Recepção', 'CONFIRMED', [
          confirmedPerson('Pessoa Fictícia 8'),
        ], 2),
      ],
    },
    {
      id: 5,
      name: 'Portaria Fictícia',
      required: 2,
      filled: 1,
      confirmed: 0,
      pending_confirmation: 1,
      status: 'PENDING_CONFIRMATION',
      attention_details: ['Portaria — vaga em aberto.'],
      positions: [
        positionFixture(35, 'Portaria', 'OPEN', [
          pendingPerson('Pessoa Fictícia 9'),
        ], 2),
      ],
    },
  ],
  attention: [
    'Mídia Fictícia: Transmissão — vaga aberta.',
    'Louvor Fictício: Vocal — vaga aberta.',
    'Som Fictício: Mesa — aguardando confirmação.',
    'Portaria Fictícia: Portaria — vaga em aberto.',
  ],
  updated_at: '2026-12-10T21:00:00Z',
};

export const schedulingNoScaleActivityFixture: SchedulingActivity = {
  id: 103,
  date: '2026-12-24',
  start_time: '19:00',
  end_time: null,
  title: 'Aviso Geral Fictício',
  category: 'EVENTO',
  requires_scale: false,
  status: 'NO_SCALE',
  status_label: 'Não precisa de escala',
  coverage: { required: 0, filled: 0, confirmed: 0, pending_confirmation: 0 },
  departments: [],
  attention: [],
  updated_at: '2026-12-10T21:00:00Z',
};

const exportCameraPosition = exportPositionFixture(
  positionFixture(41, 'Fotografia', 'CONFIRMED', [
    confirmedPerson('Pessoa Fictícia Confirmada'),
  ], 1, 'Câmera'),
  'Fotografia (Câmera) — confirmada '
    + '(Pessoa Fictícia Confirmada)',
  2,
);

const exportSupportPosition = exportPositionFixture(
  positionFixture(42, 'Apoio', 'PENDING', [
    pendingPerson('Pessoa Fictícia Pendente'),
  ]),
  'Apoio — aguardando confirmação '
    + '(Pessoa Fictícia Pendente)',
);

const exportOpenPosition = exportPositionFixture(
  positionFixture(43, 'Portaria', 'OPEN', [
    pendingPerson('Pessoa Fictícia Parcial'),
  ], 2),
  'Portaria — aguardando confirmação '
    + '(Pessoa Fictícia Parcial); vaga em aberto',
);

const exportDirigenteRole = {
  id: 1,
  name: 'Dirigente do culto',
  person: 'Departamento · Missões (Pessoa Fictícia 1)',
  target_type: 'DEPARTMENT' as const,
  department_name: 'Missões',
  assigned_member_name: 'Pessoa Fictícia 1',
  in_worship_order: false,
  presentation_order: null,
};

const exportPreletorRole = {
  id: 2,
  name: 'Preletor',
  person: 'Pessoa Visitante Fictícia',
  target_type: 'MANUAL' as const,
  is_visitor: true,
  department_name: '',
  assigned_member_name: '',
  in_worship_order: true,
  presentation_order: 3,
};

const exportOfertorioRole = {
  id: 3,
  name: 'Ofertório',
  person: 'Transmissão',
  target_type: 'TEAM' as const,
  department_name: '',
  assigned_member_name: '',
  in_worship_order: true,
  presentation_order: 2,
};

const exportDepartment = {
  id: 1,
  name: 'Mídia Fictícia',
  color: '#1f4468',
  status: 'OPEN_SLOTS' as const,
  status_label: 'Falta 1 pessoa',
  positions: [
    exportCameraPosition,
    exportSupportPosition,
    exportOpenPosition,
  ],
  group_assignments: [],
  department_assignments: [],
};

export const schedulingExportPreviewFixture: SchedulingExportPreview = {
  month: '2026-12',
  scope: { type: 'church', department: null, department_name: null },
  version: 2,
  updated_at: '2026-12-10T21:00:00Z',
  columns: [
    { key: 'date', label: 'Data', visible: true, order: 0 },
    { key: 'time', label: 'Horário', visible: true, order: 1 },
    { key: 'activity', label: 'Atividade', visible: true, order: 2 },
    { key: 'departments', label: 'Departamentos e funções', visible: true, order: 3 },
    { key: 'service_roles', label: 'Funções de culto', visible: true, order: 4 },
  ],
  logo_url: null,
  church_name: 'Igreja Fictícia',
  verse: 'O Senhor é meu pastor, nada me faltará (texto fictício).',
  verse_reference: 'Sl 23:1',
  verse_translation: 'Tradução Fictícia',
  footer_message: 'Mensagem fictícia revisada.',
  contact_text: 'Secretaria: (83) 0000-0000',
  official_url: 'http://localhost:3000/escalas',
  qr_url: 'data:image/png;base64,cXJmaWN0aWNpbw==',
  activities: [
    {
      id: 101,
      date: '2026-12-13',
      date_label: 'Dom 13/12',
      time_label: '18:30',
      title: 'Culto da Noite Fictício',
      category: 'CULTO',
      requires_scale: true,
      status: 'OPEN_SLOTS',
      status_label: 'Falta 1 pessoa',
      departments: [exportDepartment],
      service_roles: [
        exportDirigenteRole,
        exportPreletorRole,
        exportOfertorioRole,
      ],
      worship: {
        leadership_roles: [exportDirigenteRole],
        other_out_of_order_roles: [],
        moments: [
          {
            kind: 'TEAM',
            key: 'TEAM:2:1',
            order: 1,
            team_id: 2,
            name: 'Câmera',
            department: {
              id: 1,
              name: 'Mídia Fictícia',
              color: '#1f4468',
            },
            positions: [exportCameraPosition],
            group_assignments: [],
          },
          {
            kind: 'SERVICE_ROLE',
            key: 'SERVICE_ROLE:3',
            order: 2,
            role: exportOfertorioRole,
          },
          {
            kind: 'SERVICE_ROLE',
            key: 'SERVICE_ROLE:2',
            order: 3,
            role: exportPreletorRole,
          },
        ],
        fallback_departments: [
          {
            department: {
              id: 1,
              name: 'Mídia Fictícia',
              color: '#1f4468',
            },
            positions: [exportSupportPosition, exportOpenPosition],
            group_assignments: [],
            department_assignments: [],
          },
        ],
      },
    },
  ],
};

export const schedulingActivityDetailFixture: SchedulingActivityDetail = {
  id: 101,
  date: '2026-12-13',
  start_time: '18:30',
  end_time: '20:30',
  title: 'Culto da Noite Fictício',
  category: 'CULTO',
  location: 'Templo Fictício',
  description: 'Descrição fictícia.',
  requires_scale: true,
  source: 'CALENDAR',
  lifecycle: 'ACTIVE',
  status: 'PENDING_CONFIRMATION',
  status_label: 'Aguardando confirmação',
  coverage: { required: 1, filled: 1, confirmed: 0, pending_confirmation: 1 },
  departments: [
    {
      id: 1,
      name: 'Mídia Fictícia',
      required: 1,
      filled: 1,
      confirmed: 0,
      pending_confirmation: 1,
      status: 'PENDING_CONFIRMATION',
      status_label: 'Aguardando confirmação',
      attention: ['Mídia Fictícia: 1 confirmação pendente.'],
      attention_details: ['1 confirmação pendente.'],
      positions: [
        {
          id: 4,
          function: 'Fotografia',
          team: 'Câmera',
          required: 1,
          filled: 1,
          confirmed: 0,
          state: 'PENDING',
          state_label: 'aguardando confirmação',
          people: [
            {
              participation: 55,
              name: 'Pessoa Fictícia',
              photo_url: null,
              status: 'PENDING',
              status_label: 'Aguardando confirmação',
              source: 'APP',
            },
          ],
        },
      ],
    },
  ],
  service_roles: [
    {
      id: 1,
      name: 'Dirigente do culto',
      person: 'Departamento · Missões (Pessoa Fictícia)',
      target_type: 'DEPARTMENT',
      department_name: 'Missões',
      assigned_member_name: 'Pessoa Fictícia',
      member_id: null,
      team_id: null,
      department_id: 2,
      assigned_member_id: 42,
      manual_name: '',
    },
    {
      id: 2,
      name: 'Preletor',
      person: 'Pessoa Visitante Fictícia',
      target_type: 'MANUAL',
      is_visitor: true,
      department_name: '',
      assigned_member_name: '',
      member_id: null,
      team_id: null,
      department_id: null,
      assigned_member_id: null,
      manual_name: 'Pessoa Visitante Fictícia',
    },
    {
      id: 3,
      name: 'Ofertório',
      person: 'Transmissão',
      target_type: 'TEAM',
      department_name: '',
      assigned_member_name: '',
      member_id: null,
      team_id: 3,
      department_id: null,
      assigned_member_id: null,
      manual_name: '',
    },
  ],
  scale: {
    id: 9,
    status: 'PUBLISHED',
    status_label: 'Publicada',
    version: 2,
    published_at: '2026-12-09T12:00:00Z',
    updated_at: '2026-12-10T21:00:00Z',
  },
  attention: ['Mídia Fictícia: 1 confirmação pendente.'],
  updated_at: '2026-12-10T21:00:00Z',
};

export const schedulingScaleFixture: SchedulingScale = {
  id: 9,
  activity: 101,
  status: 'DRAFT',
  status_label: 'Rascunho',
  version: 0,
  published_at: null,
  updated_at: '2026-12-10T21:00:00Z',
  exists: true,
  notes: '',
  can_manage: true,
  sections: [
    {
      id: 3,
      department: 1,
      department_name: 'Mídia Fictícia',
      notes: '',
      positions: [
        {
          id: 4,
          function: 10,
          function_name: 'Fotografia',
          team: 2,
          team_name: 'Câmera',
          required_count: 1,
          sort_order: 0,
          notes: '',
          participations: [
            {
              id: 55,
              collaborator: 7,
              collaborator_name: 'Pessoa Fictícia',
              collaborator_photo: null,
              status: 'PENDING',
              status_label: 'Aguardando confirmação',
              source: 'APP',
            },
          ],
        },
      ],
    },
  ],
  service_roles: [
    {
      id: 1,
      name: 'Dirigente do culto',
      sort_order: 0,
      member: 42,
      member_name: 'Pessoa Fictícia',
      team: null,
      team_name: '',
      department: null,
      department_name: '',
      assigned_member: null,
      assigned_member_name: '',
      manual_name: '',
      notes: '',
    },
  ],
};
