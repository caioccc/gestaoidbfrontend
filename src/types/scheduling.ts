// Tipos do módulo de escalas.
// Espelham specs/005-gestao-escalas/contracts/scheduling-api.md. Datas em
// YYYY-MM-DD, meses em YYYY-MM e timestamps em ISO-8601 UTC.

export type SchedulingScopeType = 'church' | 'department';
export type SchedulingScopeParam = 'church' | `department:${number}`;
export type SchedulingExportFormat = 'cards' | 'matrix';

export type SchedulingActivityStatus =
  | 'READY'
  | 'OPEN_SLOTS'
  | 'PENDING_CONFIRMATION'
  | 'NO_SCALE'
  | 'CANCELLED';

export type SchedulingPlanningPeriod = 'WEEK' | 'FORTNIGHT' | 'MONTH';
export type SchedulingActivitySource = 'CALENDAR' | 'AVULSA';
export type SchedulingActivityLifecycle = 'ACTIVE' | 'CANCELLED';
export type SchedulingScaleStatus = 'DRAFT' | 'PUBLISHED';
export type SchedulingDepartmentRole = 'LEADER' | 'COORDINATOR' | 'SECRETARIAT';
export type SchedulingCollaboratorSource = 'MEMBER' | 'MANUAL';
export type SchedulingParticipationStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'DECLINED'
  | 'ABSENCE_NOTICED'
  | 'SUBSTITUTED';
export type SchedulingParticipationSource = 'APP' | 'LEADER';
export type SchedulingGroupAssignmentStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'ABSENCE_NOTICED';
export type SchedulingDepartmentAssignmentStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'ABSENCE_NOTICED';

export interface SchedulingGroupOrder {
  team: number | null;
  team_name: string;
  order: number;
}
export type SchedulingAbsenceStatus = 'OPEN' | 'ACKNOWLEDGED' | 'CLOSED';
export type SchedulingCoverageStatus =
  | 'OPEN'
  | 'INVITED'
  | 'ACCEPTED'
  | 'APPROVED'
  | 'SUBSTITUTED'
  | 'NO_REPLACEMENT'
  | 'CANCELLED';
export type SchedulingInviteStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'DECLINED'
  | 'EXPIRED';
export type SchedulingExportScope = 'CHURCH' | 'DEPARTMENT';
export type SchedulingPositionDisplayState =
  | 'OPEN'
  | 'ASSIGNED'
  | 'PENDING'
  | 'CONFIRMED';
export type SchedulingServiceRoleTargetType =
  | 'MEMBER'
  | 'TEAM'
  | 'DEPARTMENT'
  | 'MANUAL';

export interface SchedulingOrderItem {
  kind: 'TEAM' | 'SERVICE_ROLE';
  team?: number | null;
  service_role?: number | null;
  name: string;
  order: number;
}

export interface SchedulingServiceRoleView {
  id: number;
  name: string;
  person: string;
  has_responsible?: boolean;
  in_worship_order?: boolean;
  member_photo_url?: string | null;
  assigned_member_photo_url?: string | null;
  department_color?: string | null;
  presentation_order?: number | null;
  target_type?: SchedulingServiceRoleTargetType;
  department_name?: string;
  assigned_member_name?: string;
  member_id?: number | null;
  team_id?: number | null;
  team_name?: string;
  team?: string;
  department_id?: number | null;
  assigned_member_id?: number | null;
  manual_name?: string;
  notes?: string;
}

export interface SchedulingScope {
  type: SchedulingScopeType;
  department: number | null;
  department_name?: string | null;
}

export interface SchedulingCoverageSummary {
  required: number;
  filled: number;
  confirmed: number;
  pending_confirmation: number;
}

export interface SchedulingPositionPerson {
  participation?: number | null;
  name: string;
  status: SchedulingParticipationStatus;
  status_label: string;
  display_state: SchedulingPositionDisplayState | '';
  display_state_label: string;
  can_update_status?: boolean;
}

export interface SchedulingDepartmentPosition {
  id: number;
  function: string;
  team: string;
  team_id?: number | null;
  required: number;
  filled: number;
  state: SchedulingPositionDisplayState;
  state_label: string;
  presentation_order?: number | null;
  people: SchedulingPositionPerson[];
}

export interface SchedulingGroupAssignment {
  id: number;
  team: number | null;
  team_name: string;
  status: SchedulingGroupAssignmentStatus;
  status_label: string;
  state: SchedulingPositionDisplayState;
  state_label: string;
  presentation_order?: number | null;
  can_update_status?: boolean;
}

export interface SchedulingDepartmentCoverage {
  id: number;
  name: string;
  color?: string;
  required: number;
  filled: number;
  confirmed: number;
  pending_confirmation: number;
  status: SchedulingActivityStatus;
  status_label?: string;
  attention_details: string[];
  positions: SchedulingDepartmentPosition[];
  group_assignments?: SchedulingGroupAssignment[];
  department_assignments?: SchedulingDepartmentAssignmentView[];
  group_order?: SchedulingGroupOrder[];
}

export interface SchedulingDepartmentAssignmentView {
  id: number;
  department: number | null;
  department_name: string;
  status: SchedulingDepartmentAssignmentStatus;
  status_label: string;
  state: SchedulingPositionDisplayState;
  state_label: string;
  source?: SchedulingParticipationSource;
  can_update_status?: boolean;
}

export interface SchedulingActivity {
  id: number;
  date: string;
  start_time: string | null;
  end_time: string | null;
  title: string;
  category: string;
  requires_scale: boolean;
  status: SchedulingActivityStatus;
  status_label: string;
  coverage: SchedulingCoverageSummary;
  departments: SchedulingDepartmentCoverage[];
  service_roles?: SchedulingServiceRoleView[];
  order_items?: SchedulingOrderItem[];
  attention: string[];
  updated_at: string;
  location?: string;
  description?: string;
  source?: SchedulingActivitySource;
  lifecycle?: SchedulingActivityLifecycle;
  duplicate_warning?: SchedulingDuplicateWarning | null;
}

export interface SchedulingDuplicateWarning {
  code: string;
  detail: string;
  activity_id?: number;
}

export interface SchedulingOverview {
  month: string;
  scope: SchedulingScope;
  version: number;
  updated_at: string | null;
  summary: {
    activities: number;
    attention: number;
    ready: number;
  };
  activities: SchedulingActivity[];
}

export interface SchedulingDepartment {
  id: number;
  name: string;
  color: string;
  active: boolean;
  planning_period: SchedulingPlanningPeriod;
  confirmation_required: boolean;
  substitution_approval_required: boolean;
  teams_count?: number;
  collaborators_count?: number;
  sector?: number | null;
  ministry_areas?: number[];
  can_manage?: boolean;
  leaders?: Array<{ id: number; name: string }>;
  managed_team_ids?: number[];
  teams?: SchedulingTeam[];
  functions?: SchedulingDepartmentFunction[];
  collaborators?: SchedulingCollaborator[];
}

export interface SchedulingSector {
  id: number;
  name: string;
}

export interface SchedulingTeam {
  id: number;
  department: number;
  name: string;
  is_active: boolean;
  sort_order: number;
  leaders?: Array<{ id: number; name: string }>;
  can_manage?: boolean;
  leader_ids?: number[];
}

export interface SchedulingDepartmentFunction {
  id: number;
  department: number;
  team: number | null;
  name: string;
  is_active: boolean;
  sort_order: number;
}

export interface SchedulingCollaboratorFunction {
  id?: number;
  function: number;
  function_name?: string;
  is_primary?: boolean;
  is_active?: boolean;
  notes?: string;
}

export interface SchedulingCollaborator {
  id: number;
  department: number;
  team?: number | null;
  team_name?: string | null;
  member: number | null;
  name?: string;
  manual_name?: string;
  manual_phone?: string;
  source: SchedulingCollaboratorSource;
  has_account?: boolean;
  is_active: boolean;
  photo_url?: string | null;
  functions?: SchedulingCollaboratorFunction[];
}

export interface SchedulingPosition {
  id?: number;
  department: number;
  function: number;
  team: number | null;
  required_count: number;
  sort_order?: number;
  notes?: string;
}

export interface SchedulingServiceRole {
  id?: number;
  name: string;
  sort_order?: number;
  in_worship_order?: boolean;
  presentation_order?: number | null;
  member: number | null;
  member_name?: string;
  team: number | null;
  team_name?: string;
  department?: number | null;
  department_name?: string;
  assigned_member?: number | null;
  assigned_member_name?: string;
  manual_name?: string;
  notes?: string;
}

export interface SchedulingParticipation {
  id: number;
  scale: number;
  scale_section: number;
  position: number;
  collaborator: number;
  collaborator_name?: string;
  collaborator_photo?: string | null;
  function_name?: string;
  team_name?: string;
  status: SchedulingParticipationStatus;
  source: SchedulingParticipationSource;
  confirmed_by?: number | null;
  confirmed_at?: string | null;
  notes?: string;
}

export interface SchedulingScaleParticipation {
  id: number;
  collaborator: number;
  collaborator_name: string;
  collaborator_photo: string | null;
  status: SchedulingParticipationStatus;
  status_label: string;
  source: SchedulingParticipationSource;
  substituted_by_name?: string;
  replaces_name?: string;
}

export interface SchedulingScalePosition {
  id: number;
  function: number;
  function_name: string;
  team: number | null;
  team_name: string;
  required_count: number;
  sort_order: number;
  presentation_order?: number | null;
  notes: string;
  participations: SchedulingScaleParticipation[];
}

export interface SchedulingScaleGroupAssignment {
  id: number;
  team: number | null;
  team_name: string;
  status: SchedulingGroupAssignmentStatus;
  status_label: string;
  presentation_order?: number | null;
  source: SchedulingParticipationSource;
}

export interface SchedulingScaleDepartmentAssignment {
  id: number;
  department: number | null;
  department_name: string;
  status: SchedulingDepartmentAssignmentStatus;
  status_label: string;
  source: SchedulingParticipationSource;
}

export interface SchedulingScaleSection {
  id: number;
  department: number;
  department_name: string;
  notes: string;
  positions: SchedulingScalePosition[];
  group_assignments?: SchedulingScaleGroupAssignment[];
  department_assignments?: SchedulingScaleDepartmentAssignment[];
  group_order?: SchedulingGroupOrder[];
}

export interface SchedulingScale {
  id: number | null;
  activity: number;
  status: SchedulingScaleStatus;
  status_label: string;
  version: number;
  published_at: string | null;
  updated_at: string | null;
  exists: boolean;
  notes: string;
  sections: SchedulingScaleSection[];
  service_roles: SchedulingServiceRole[];
  can_manage: boolean;
  can_reorder_groups?: boolean;
  warnings?: string[];
  official_url?: string;
  order_items?: SchedulingOrderItem[];
}

export interface SchedulingScalePositionPayload {
  id?: number;
  function: number;
  team?: number | null;
  required_count: number;
  sort_order?: number;
  notes?: string;
  collaborators?: number[];
  substitutions?: Array<{
    original: number;
    substitute: number;
  }>;
}

export interface SchedulingServiceRolePayload {
  id?: number;
  name: string;
  sort_order?: number;
  in_worship_order?: boolean;
  member?: number | null;
  team?: number | null;
  department?: number | null;
  assigned_member?: number | null;
  manual_name?: string;
  notes?: string;
}

export interface SchedulingScalePayload {
  departments: Array<{
    department: number;
    notes?: string;
    positions: SchedulingScalePositionPayload[];
    group_assignments?: Array<{ team: number }>;
    department_assignments?: Array<{ department: number }>;
  }>;
  service_roles?: SchedulingServiceRolePayload[];
  moment_order?: Array<{
    kind: 'TEAM' | 'SERVICE_ROLE';
    id: number;
  }>;
  notes?: string;
  partial?: boolean;
}

export interface SchedulingAbsenceNotice {
  id: number;
  participation: number;
  requested_by: number | null;
  reason_visibility: 'DEPARTMENT_PASTOR' | 'DEPARTMENT_PASTOR_ADMIN';
  status: SchedulingAbsenceStatus;
  owner: number | null;
  deadline: string | null;
  acknowledged_at: string | null;
  closed_at: string | null;
  /** Presente apenas para quem pode ver o motivo. */
  reason_text?: string;
}

export interface SchedulingCoverageInvite {
  id: number;
  coverage: number;
  collaborator: number;
  collaborator_name?: string;
  status: SchedulingInviteStatus;
  invited_at: string;
  responded_at: string | null;
}

export interface SchedulingCoverage {
  id: number;
  absence_notice: number;
  status: SchedulingCoverageStatus;
  original_participation: number;
  substitute_participation: number | null;
  substitute_collaborator: number | null;
  approved_by: number | null;
  approved_at: string | null;
  closed_at: string | null;
  close_reason: string;
  notes: string;
  invites?: SchedulingCoverageInvite[];
}

export interface SchedulingAlert {
  type: string;
  title: string;
  detail?: string;
  activity_id?: number;
  participation_id?: number;
  absence_notice_id?: number;
  coverage_id?: number;
  seen?: boolean;
}

export interface SchedulingAlertsResponse {
  generated_at: string;
  alerts: SchedulingAlert[];
}

export interface SchedulingPdfColumn {
  key: string;
  label: string;
  visible: boolean;
  order: number;
}

export interface SchedulingExportPosition {
  function: string;
  team: string;
  state: SchedulingPositionDisplayState;
  state_label: string;
  presentation_order?: number | null;
  line: string;
  people: SchedulingPositionPerson[];
}

export interface SchedulingExportGroupAssignment {
  team: string;
  team_name: string;
  status: SchedulingGroupAssignmentStatus;
  state: SchedulingPositionDisplayState;
  state_label: string;
  presentation_order?: number | null;
  line: string;
}

export interface SchedulingExportDepartmentAssignment {
  department: string | number | null;
  department_name: string;
  status: SchedulingDepartmentAssignmentStatus;
  state: SchedulingPositionDisplayState;
  state_label: string;
  line: string;
}

export interface SchedulingExportDepartment {
  id: number;
  name: string;
  positions: SchedulingExportPosition[];
  group_assignments?: SchedulingExportGroupAssignment[];
  department_assignments?: SchedulingExportDepartmentAssignment[];
  group_order?: SchedulingGroupOrder[];
}

export type SchedulingExportServiceRole = SchedulingServiceRoleView;

export interface SchedulingExportActivity {
  id: number;
  date: string;
  date_label: string;
  time_label: string;
  title: string;
  category: string;
  requires_scale: boolean;
  status: SchedulingActivityStatus;
  status_label: string;
  departments: SchedulingExportDepartment[];
  service_roles: SchedulingExportServiceRole[];
  order_items?: SchedulingOrderItem[];
}

export interface SchedulingExportPreview {
  month: string;
  scope: SchedulingScope;
  version: number;
  updated_at: string | null;
  columns: SchedulingPdfColumn[];
  logo_url: string | null;
  church_name: string;
  verse: string;
  verse_reference: string;
  verse_translation: string;
  footer_message: string;
  contact_text: string;
  official_url: string;
  qr_url: string;
  activities: SchedulingExportActivity[];
}

export interface SchedulingExportText {
  text: string;
  version: number;
  updated_at: string | null;
  official_url: string;
}

export interface SchedulingParticipationPerson {
  participation: number;
  name: string;
  photo_url: string | null;
  status: SchedulingParticipationStatus;
  status_label: string;
  source: SchedulingParticipationSource;
  can_update_status?: boolean;
  substituted_by_name?: string;
  replaces_name?: string;
}

export interface SchedulingActivityPositionDetail {
  id: number;
  function: string;
  team: string;
  team_id?: number | null;
  required: number;
  filled: number;
  confirmed: number;
  state: SchedulingPositionDisplayState;
  state_label: string;
  presentation_order?: number | null;
  people: SchedulingParticipationPerson[];
}

export interface SchedulingActivityGroupAssignment {
  id: number;
  team: number | null;
  team_name: string;
  status: SchedulingGroupAssignmentStatus;
  status_label: string;
  state: SchedulingPositionDisplayState;
  state_label: string;
  presentation_order?: number | null;
  source: SchedulingParticipationSource;
  can_update_status?: boolean;
}

export interface SchedulingActivityDepartmentAssignment
  extends SchedulingDepartmentAssignmentView {
  source: SchedulingParticipationSource;
}

export interface SchedulingActivityDepartmentDetail {
  id: number;
  name: string;
  color?: string;
  required: number;
  filled: number;
  confirmed: number;
  pending_confirmation: number;
  status: SchedulingActivityStatus;
  status_label: string;
  attention: string[];
  attention_details: string[];
  positions: SchedulingActivityPositionDetail[];
  group_assignments?: SchedulingActivityGroupAssignment[];
  department_assignments?: SchedulingActivityDepartmentAssignment[];
  group_order?: SchedulingGroupOrder[];
}

export interface SchedulingActivityScaleInfo {
  id: number;
  status: SchedulingScaleStatus;
  status_label: string;
  version: number;
  published_at: string | null;
  updated_at: string | null;
}

export interface SchedulingActivityDetail {
  id: number;
  date: string;
  start_time: string | null;
  end_time: string | null;
  title: string;
  category: string;
  location: string;
  description: string;
  requires_scale: boolean;
  source: SchedulingActivitySource;
  lifecycle: SchedulingActivityLifecycle;
  status: SchedulingActivityStatus;
  status_label: string;
  coverage: SchedulingCoverageSummary;
  departments: SchedulingActivityDepartmentDetail[];
  service_roles: SchedulingServiceRoleView[];
  order_items?: SchedulingOrderItem[];
  scale: SchedulingActivityScaleInfo | null;
  attention: string[];
  updated_at: string | null;
  can_manage?: boolean;
  can_manage_scale?: boolean;
  can_manage_all_scale?: boolean;
  can_manage_service_roles?: boolean;
  can_reorder_groups?: boolean;
}

export interface SchedulingCreatedActivity extends SchedulingActivityDetail {
  duplicate_warning: SchedulingDuplicateWarning | null;
}

export interface SchedulingMyScheduleItem {
  participation: number;
  status: SchedulingParticipationStatus;
  status_label: string;
  source: SchedulingParticipationSource;
  confirmed_at: string | null;
  activity: number;
  activity_title: string;
  date: string;
  start_time: string | null;
  end_time: string | null;
  location: string;
  department_name: string;
  function_name: string;
  team_name: string;
}

export interface SchedulingParticipationStatusResponse {
  id: number;
  status: SchedulingParticipationStatus;
  status_label: string;
  source: SchedulingParticipationSource;
  confirmed_at: string | null;
  confirmed_by_name: string;
}

export interface SchedulingGroupAssignmentStatusResponse {
  id: number;
  status: SchedulingGroupAssignmentStatus;
  status_label: string;
  source: SchedulingParticipationSource;
  confirmed_at: string | null;
  confirmed_by_name: string;
}

export interface SchedulingDepartmentAssignmentStatusResponse {
  id: number;
  status: SchedulingDepartmentAssignmentStatus;
  status_label: string;
  source: SchedulingParticipationSource;
  confirmed_at: string | null;
  confirmed_by_name: string;
}

export interface SchedulingGroupOrderResponse {
  activity: number;
  version: number;
  group_order: SchedulingGroupOrder[];
}

export interface SchedulingAbsenceResponse {
  id: number;
  status: SchedulingAbsenceStatus;
  status_label: string;
  created_at: string;
  requested_by_name?: string;
  owner_name?: string;
  participation?: SchedulingParticipationStatusResponse | null;
  group_assignment?: SchedulingGroupAssignmentStatusResponse | null;
  department_assignment?: SchedulingDepartmentAssignmentStatusResponse | null;
}

export interface SchedulingLegacyAssignment {
  id: number;
  ministry_name: string;
  role_name: string;
  user_name: string;
  status: string;
  notes: string;
}

export interface SchedulingLegacyScale {
  id: number;
  date: string;
  time: string | null;
  theme: string;
  is_published: boolean;
  created_by_name: string;
  imported_at: string;
  assignments: SchedulingLegacyAssignment[];
}

export interface SchedulingSettings {
  pdf_columns: SchedulingPdfColumn[];
  verse: string;
  verse_reference: string;
  verse_translation: string;
  footer_message: string;
  contact_text: string;
  confirmation_required_default: boolean;
  substitution_approval_required_default: boolean;
  allow_admin_technician_reason_access: boolean;
  updated_at?: string;
}

export interface SchedulingErrorPayload {
  code: string;
  detail: string;
}

export interface SchedulingPaginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export type SchedulingList<T> = T[] | SchedulingPaginated<T>;

export interface SchedulingHealth {
  status: string;
  module: string;
}

export interface SchedulingActivityPayload {
  date: string;
  start_time?: string | null;
  end_time?: string | null;
  title: string;
  category?: string;
  location?: string;
  description?: string;
  requires_scale?: boolean;
  departments?: number[];
  service_roles?: SchedulingServiceRolePayload[];
}

export interface SchedulingDepartmentPayload {
  name?: string;
  color?: string;
  is_active?: boolean;
  sector?: number | null;
  planning_period?: SchedulingPlanningPeriod;
  confirmation_required?: boolean;
  substitution_approval_required?: boolean;
  ministry_areas?: number[];
}

export interface SchedulingCollaboratorPayload {
  member?: number | null;
  manual_name?: string;
  manual_phone?: string;
  team?: number | null;
  is_active?: boolean;
  functions?: Array<{ function: number; is_primary?: boolean }>;
}

export interface SchedulingImportRow {
  member_id: number;
  name: string;
  has_account: boolean;
  area?: string;
  already_linked?: boolean;
  suggested_function: number | null;
}

export interface SchedulingImportPreview {
  active_members: number;
  with_account: number;
  without_account: number;
  already_linked: number;
  suggested: SchedulingImportRow[];
  rows?: SchedulingImportRow[];
}

export interface SchedulingImportCommitPayload {
  member_ids: number[];
  functions_by_member?: Record<string, number[] | number>;
  team?: number | null;
}

export interface SchedulingImportResult {
  created: number;
  skipped: number;
}

export interface SchedulingCandidateCollaborator {
  id: number;
  department: number;
  member: number | null;
  name: string;
  source: SchedulingCollaboratorSource;
  has_account: boolean;
  is_active: boolean;
  team?: number | null;
  team_name?: string;
  photo_url: string | null;
  functions: Array<{
    function: number;
    function_name: string;
    is_primary: boolean;
    is_active: boolean;
  }>;
}

export interface SchedulingCandidateMember {
  member_id: number;
  name: string;
  has_account: boolean;
  status: string;
  area?: string;
  already_linked: boolean;
}

export interface SchedulingCandidates {
  collaborators: SchedulingCandidateCollaborator[];
  directory: SchedulingCandidateMember[];
}

export interface SchedulingAbsencePayload {
  reason?: string;
}

export interface SchedulingCoverageClosePayload {
  outcome: 'SUBSTITUTED' | 'NO_REPLACEMENT';
  substitute_participation?: number;
  reason?: string;
}

