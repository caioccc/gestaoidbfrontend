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
export type SchedulingAbsenceNextStep =
  | 'CHOOSE_SUBSTITUTE'
  | 'REGISTER_ACKNOWLEDGMENT'
  | null;
export type SchedulingPendingAcknowledgmentReasonCategory =
  | 'NO_SUBSTITUTE'
  | 'TEAM_REORGANIZED'
  | '';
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

export interface SchedulingServiceRolePersonEntry {
  id?: number | null;
  member?: number | null;
  member_name?: string;
  manual_name?: string;
  name?: string;
  is_visitor?: boolean;
  member_photo_url?: string | null;
}

export interface SchedulingServiceRoleView {
  id: number;
  name: string;
  person: string;
  has_responsible?: boolean;
  is_visitor?: boolean;
  in_worship_order?: boolean;
  member_photo_url?: string | null;
  assigned_member_photo_url?: string | null;
  department_color?: string | null;
  presentation_order?: number | null;
  target_type?: SchedulingServiceRoleTargetType;
  department_name?: string;
  assigned_member_name?: string;
  assigned_manual_name?: string;
  member_name?: string;
  member_id?: number | null;
  team_id?: number | null;
  team_name?: string;
  team?: string;
  department_id?: number | null;
  assigned_member_id?: number | null;
  manual_name?: string;
  notes?: string;
  people?: SchedulingServiceRolePersonEntry[];
}

export interface SchedulingServiceRolePerson {
  id: number;
  name: string;
  photo_url: string | null;
  is_visitor: boolean;
}

export interface SchedulingActivityOrderResponse {
  activity: number;
  version: number;
  order_items: SchedulingOrderItem[];
}

export interface SchedulingUseScaleCandidate {
  id: number;
  title: string;
  date: string;
  start_time: string | null;
  end_time: string | null;
  status: string;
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
  absence_notice_id?: number | null;
  has_reason?: boolean;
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
  absence_notice_id?: number | null;
  has_reason?: boolean;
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
  absence_notice_id?: number | null;
  has_reason?: boolean;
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
  has_occurred?: boolean;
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
  pending_acknowledgment?: SchedulingPendingAcknowledgment | null;
  can_acknowledge_pending?: boolean;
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
  teams_count?: number;
  collaborators_count?: number;
  sector?: number | null;
  ministry_areas?: number[];
  can_manage?: boolean;
  leaders?: Array<{
    id: number;
    name: string;
    member_id?: number | null;
    photo_url?: string | null;
  }>;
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
  used_in_activities?: boolean;
  default_required_count?: number;
  rotation_enabled?: boolean;
}

export interface SchedulingCollaboratorFunction {
  id?: number;
  function: number;
  function_name?: string;
  is_primary?: boolean;
  is_active?: boolean;
  in_rotation?: boolean;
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
  assigned_manual_name?: string;
  manual_name?: string;
  notes?: string;
  people?: SchedulingServiceRolePersonEntry[];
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
  assigned_manual_name?: string;
  manual_name?: string;
  people?: Array<{ member?: number | null; manual_name?: string }>;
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
  status: SchedulingAbsenceStatus;
  status_label: string;
  created_at: string;
  closed_at: string | null;
  has_reason: boolean;
  next_step: SchedulingAbsenceNextStep;
  target_type:
    | 'PARTICIPATION'
    | 'GROUP_ASSIGNMENT'
    | 'DEPARTMENT_ASSIGNMENT';
  target_id: number;
  target_name: string;
  function_name?: string;
  team_name?: string;
  position_id?: number | null;
  activity: number;
  activity_title: string;
  activity_date: string;
  activity_start_time?: string | null;
  department: number;
  department_name: string;
  requested_by_name?: string;
  owner_name?: string;
}

export interface SchedulingPendingAcknowledgment {
  id: number;
  active: boolean;
  acknowledged_by_name: string;
  acknowledged_at: string | null;
  reason_category: SchedulingPendingAcknowledgmentReasonCategory | string;
  invalidated_at: string | null;
  invalidated_reason: string;
  undone_at?: string | null;
  scope_department?: number | null;
}

export interface SchedulingPendingAcknowledgmentPayload {
  reason_category?: 'NO_SUBSTITUTE' | 'TEAM_REORGANIZED';
  undo?: boolean;
}

export interface SchedulingPdfColumn {
  key: string;
  label: string;
  visible: boolean;
  order: number;
}

export interface SchedulingExportPosition {
  id?: number;
  function: string;
  team: string;
  team_id?: number | null;
  state: SchedulingPositionDisplayState;
  state_label: string;
  presentation_order?: number | null;
  line: string;
  people: SchedulingPositionPerson[];
  open_count?: number;
}

export interface SchedulingExportGroupAssignment {
  id?: number;
  team: string;
  team_id?: number | null;
  team_name: string;
  status: SchedulingGroupAssignmentStatus;
  state: SchedulingPositionDisplayState;
  state_label: string;
  presentation_order?: number | null;
  line: string;
}

export interface SchedulingExportDepartmentAssignment {
  id?: number;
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
  color?: string | null;
  status?: SchedulingActivityStatus;
  status_label?: string;
  positions: SchedulingExportPosition[];
  group_assignments?: SchedulingExportGroupAssignment[];
  department_assignments?: SchedulingExportDepartmentAssignment[];
  group_order?: SchedulingGroupOrder[];
}

export type SchedulingExportServiceRole = SchedulingServiceRoleView;

export interface SchedulingExportWorshipDepartment {
  id: number;
  name: string;
  color?: string | null;
}

export interface SchedulingExportWorshipTeamMoment {
  kind: 'TEAM';
  key: string;
  order: number | null;
  team_id?: number | null;
  name: string;
  department: SchedulingExportWorshipDepartment;
  positions: SchedulingExportPosition[];
  group_assignments: SchedulingExportGroupAssignment[];
}

export interface SchedulingExportWorshipRoleMoment {
  kind: 'SERVICE_ROLE';
  key: string;
  order: number | null;
  role: SchedulingExportServiceRole;
}

export type SchedulingExportWorshipMoment =
  | SchedulingExportWorshipTeamMoment
  | SchedulingExportWorshipRoleMoment;

export interface SchedulingExportFallbackDepartment {
  department: SchedulingExportWorshipDepartment;
  positions: SchedulingExportPosition[];
  group_assignments: SchedulingExportGroupAssignment[];
  department_assignments: SchedulingExportDepartmentAssignment[];
}

export interface SchedulingExportWorship {
  leadership_roles: SchedulingExportServiceRole[];
  other_out_of_order_roles: SchedulingExportServiceRole[];
  moments: SchedulingExportWorshipMoment[];
  fallback_departments: SchedulingExportFallbackDepartment[];
}

export interface SchedulingExportActivity {
  id: number;
  date: string;
  date_label: string;
  time_label: string;
  title: string;
  category: string;
  requires_scale: boolean;
  has_occurred?: boolean;
  status: SchedulingActivityStatus;
  status_label: string;
  departments: SchedulingExportDepartment[];
  service_roles: SchedulingExportServiceRole[];
  worship: SchedulingExportWorship;
  order_items?: SchedulingOrderItem[];
  pending_acknowledgment?: SchedulingPendingAcknowledgment | null;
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
  absence_notice_id?: number | null;
  has_reason?: boolean;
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
  absence_notice_id?: number | null;
  has_reason?: boolean;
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
  has_occurred?: boolean;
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
  pending_acknowledgment?: SchedulingPendingAcknowledgment | null;
  can_acknowledge_pending?: boolean;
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
  updated_at?: string;
}

export interface SchedulingAbsenceNoticeReason {
  id: number;
  reason_text: string;
  has_reason: boolean;
}

export interface SchedulingMyScheduleExport {
  text: string;
  version: number;
  updated_at: string | null;
  official_url: string;
  church_name: string;
  logo_url: string | null;
  participations: SchedulingMyScheduleItem[];
}

export type SchedulingScopeRole =
  | 'LEADER'
  | 'COORDINATOR'
  | 'SECRETARIAT';

export interface SchedulingScopeUser {
  id: number;
  name: string;
  photo_url?: string | null;
}

export interface SchedulingDepartmentRoleEntry {
  id: number;
  department: number;
  department_name: string;
  user: number;
  user_name: string;
  user_photo_url?: string | null;
  role: SchedulingScopeRole;
  role_label: string;
  is_active: boolean;
}

export interface SchedulingSectorRoleEntry {
  id: number;
  sector: number;
  sector_name: string;
  user: number;
  user_name: string;
  user_photo_url?: string | null;
  role: SchedulingScopeRole;
  role_label: string;
  is_active: boolean;
}

export interface SchedulingDepartmentRolePayload {
  department: number;
  user: number;
  role: SchedulingScopeRole;
  is_active?: boolean;
}

export interface SchedulingSectorRolePayload {
  sector: number;
  user: number;
  role: SchedulingScopeRole;
  is_active?: boolean;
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
  ministry_areas?: number[];
}

export interface SchedulingCollaboratorPayload {
  member?: number | null;
  manual_name?: string;
  manual_phone?: string;
  team?: number | null;
  is_active?: boolean;
  functions?: Array<{
    function: number;
    is_primary?: boolean;
    in_rotation?: boolean;
  }>;
}

export interface SchedulingRotationSuggestedPerson {
  collaborator_id: number;
  name: string;
}

export interface SchedulingRotationItem {
  function: number;
  rotation_enabled: boolean;
  suggested: SchedulingRotationSuggestedPerson[];
}

export interface SchedulingRotationSuggestions {
  items: SchedulingRotationItem[];
}

export interface SchedulingRotationRequestItem {
  function: number;
  count: number;
  exclude_collaborator_ids?: number[];
}

export interface SchedulingImportRow {
  member_id: number;
  name: string;
  has_account: boolean;
  area?: string;
  already_linked?: boolean;
  suggested_function: number | null;
  photo_url?: string | null;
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
  photo_url?: string | null;
}

export interface SchedulingCandidates {
  collaborators: SchedulingCandidateCollaborator[];
  directory: SchedulingCandidateMember[];
}

export interface SchedulingAbsencePayload {
  reason?: string;
}

export interface SchedulingPendingAcknowledgmentResponse {
  activity: SchedulingActivityDetail;
  pending_acknowledgment: SchedulingPendingAcknowledgment | null;
  version: number;
}


export interface SchedulingCopySource {
  id: number;
  title: string;
  date: string;
  start_time: string | null;
}

export interface SchedulingCopySkippedEntry {
  type:
    | 'person_inactive'
    | 'person_conflict'
    | 'function_missing'
    | 'group_inactive'
    | 'service_role_people_only'
    | 'service_role_unavailable'
    | 'already_present'
    | 'department_inactive';
  name: string;
  detail: string;
  reason_code?: string;
  department?: number | null;
}

export interface SchedulingCopyPositionPreview {
  function: number | null;
  function_name: string;
  required_count: number;
  people: string[];
}

export interface SchedulingCopyItem {
  kind: 'team' | 'unassigned' | 'department_assignment';
  team: number | null;
  name: string;
  already_present: boolean;
  positions_count: number;
  people_count: number;
  has_group_assignment: boolean;
  positions: SchedulingCopyPositionPreview[];
}

export interface SchedulingCopyDepartmentPreview {
  id: number;
  name: string;
  color: string;
  positions_count: number;
  people_count: number;
  items: SchedulingCopyItem[];
}

export interface SchedulingCopyServiceRolePreview {
  name: string;
  already_present: boolean;
  target_type: 'MEMBER' | 'TEAM' | 'DEPARTMENT' | 'MANUAL';
  target_label: string;
  notes: string;
  people_only: boolean;
  available?: boolean;
}

export interface SchedulingCopyPreview {
  code?: string;
  has_previous: boolean;
  previous: SchedulingCopySource | null;
  source: SchedulingCopySource | null;
  can_manage_service_roles: boolean;
  departments: SchedulingCopyDepartmentPreview[];
  service_roles: SchedulingCopyServiceRolePreview[];
  skipped: SchedulingCopySkippedEntry[];
  has_copyable: boolean;
}

export interface SchedulingCopyCandidate {
  id: number;
  title: string;
  date: string;
  start_time: string | null;
  positions: number;
  people: number;
  is_latest: boolean;
}

export interface SchedulingCopyCandidates {
  month: string | null;
  latest_id: number | null;
  results: SchedulingCopyCandidate[];
}

export interface SchedulingCopySelection {
  team_ids: number[];
  unassigned_department_ids: number[];
  department_assignment_ids: number[];
  service_role_names: string[];
}

export interface SchedulingCopyPayload {
  include_people?: boolean;
  selection?: SchedulingCopySelection;
}

export interface SchedulingCopyApplied {
  created: boolean;
  positions: number;
  people: number;
  group_assignments: number;
  department_assignments: number;
  service_roles: number;
  order_copied: boolean;
}

export interface SchedulingCopyResult extends SchedulingScale {
  source?: SchedulingCopySource;
  applied?: SchedulingCopyApplied;
  skipped?: SchedulingCopySkippedEntry[];
}
