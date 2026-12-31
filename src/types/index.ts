// Tipos compartilhados do frontend - Gestão IDB
// Refletem as respostas do backend Django/DRF

export type ChurchType = 'INDEPENDENT' | 'CONGREGATION';
export type Role =
  | 'MEMBRO'
  | 'PASTOR'
  | 'ADMIN_TECNICO'
  | 'SECRETARIA'
  | 'TESOUREIRO'
  | 'INTERCESSAO'
  | 'LOUVOR'
  | 'MUSICO'
  | 'PROFESSOR_EBD'
  | 'PROFESSOR_CFO'
  | 'LIDER_CFO'
  | 'LIDER'
  | 'LIDER_GERAL_GC'
  | 'LIDER_GC';

export interface Church {
  disabled_features?: string[];
  id: number;
  name: string;
  church_type: ChurchType;
  church_type_display?: string;
  parent_church: number | null;
  is_approved: boolean;
  accounting_category?: string | null;
  pastor_name: string;
  treasurer_name: string;
  cnpj?: string;
  phone: string;
  cep: string;
  street: string;
  number: string;
  neighborhood: string;
  city: string;
  state: string;
  latitude?: number | null;
  longitude?: number | null;
  status: 'PENDING' | 'ACTIVE' | 'REJECTED';
  logo?: string | null;
  pastoral_prebenda_percent?: string;
  responsible_user_id?: number | null;
  created_at: string;
  updated_at: string;
}

export type CardTheme = 'CLASSIC' | 'BLACK_PREMIUM';

export interface CardConfig {
  card_primary_color: string;
  card_secondary_color: string;
  card_valid_until: string | null;
  card_front_phrase: string;
  card_back_phrase: string;
  card_theme?: CardTheme;
}

export interface User {
  id: number;
  email: string;
  name: string;
  is_staff: boolean;
  is_active: boolean;
  church?: Church | null;
  role?: Role | null;
  role_display?: string | null;
  can_manage_church_users?: boolean;
  assignable_roles?: Role[];
  can_access_sede_congregations?: boolean;
}

export interface LoginResponse {
  access: string;
  refresh: string;
  user: User;
}

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export type DepartmentCategory =
  | 'DIZIMO'
  | 'OFERTA'
  | 'VISAO_CORPORATIVA'
  | 'CONSTRUCAO'
  | 'ESPECIAL'
  | 'MISSOES'
  | 'MULHERES'
  | 'HOMENS'
  | 'JOVENS'
  | 'ESC_BIBLICA'
  | 'INFANTIL'
  | 'ADOLESCENTES'
  | 'CASAIS';

export interface Category {
  value: DepartmentCategory;
  label: string;
}

export interface FinancialEntry {
  id: number;
  church: number;
  date: string;
  service_description: string;
  category: DepartmentCategory;
  category_display: string;
  amount: string;
  receipt?: string | null;
  created_at: string;
}

export interface FinancialExit {
  id: number;
  church: number;
  date: string;
  description: string;
  category: DepartmentCategory;
  category_display: string;
  amount: string;
  receipt?: string | null;
  created_at: string;
}

export type FinancialReceiptType = 'SAIDA' | 'ENTRADA';

export interface FinancialReceipt {
  id: number;
  church: number;
  year: number;
  number: number;
  full_number: string;
  receipt_type: FinancialReceiptType;
  type_display: string;
  date: string;
  amount: string;
  amount_extenso: string;
  description: string;
  category?: DepartmentCategory | '';
  favored_name: string;
  favored_document?: string;
  favored_rg?: string;
  favored_city?: string;
  favored_state?: string;
  pix?: string;
  member?: number | null;
  member_name?: string | null;
  entry?: number | null;
  exit?: number | null;
  linked_description?: string;
  auto_launched: boolean;
  locked: boolean;
  pdf_url?: string | null;
  created_at: string;
  updated_at: string;
}

export interface FinancialReceiptPayload {
  receipt_type: FinancialReceiptType;
  date: string;
  amount: string | number;
  description: string;
  category?: DepartmentCategory | '';
  favored_name: string;
  favored_document?: string;
  favored_rg?: string;
  favored_city?: string;
  favored_state?: string;
  pix?: string;
  member?: number | null;
  entry?: number | null;
  exit?: number | null;
  auto_launch?: boolean;
}

export type CalendarEventCategory =
  | 'bill'
  | 'deadline'
  | 'meeting'
  | 'event'
  | 'culto'
  | 'ensaio';

export type CalendarEventAudience = 'GENERAL' | 'FINANCE';

export interface CalendarEvent {
  id: number;
  church: number;
  audience: CalendarEventAudience;
  audience_display: string;
  created_by: number | null;
  created_by_name: string;
  title: string;
  category: CalendarEventCategory;
  category_display: string;
  color: string;
  description: string;
  start_time: string | null;
  end_time: string | null;
  members: number[];
  members_names: { id: number; name: string }[];
  repeat_monthly: boolean;
  repeat_weekly: boolean;
  weekdays: number[];
  repeat_interval: number;
  repeat_end_date: string | null;
  date: string | null;
  month: number | null;
  day: number | null;
  repeat_monthly_weekday: number | null;
  repeat_monthly_ordinal: number | null;
  created_at: string;
}

export interface CalendarEventTableParams {
  year?: number;
  month?: number;
  all?: boolean;
  category?: CalendarEventCategory | '';
  search?: string;
  ordering?: string;
  page?: number;
  page_size?: number;
}

export interface CalendarEventOccurrenceRow {
  row_key: string;
  occurrence_date: string;
  event_id: number;
  title: string;
  category: CalendarEventCategory;
  category_display: string;
  audience: CalendarEventAudience;
  audience_display: string;
  color: string;
  description: string;
  start_time: string | null;
  end_time: string | null;
  created_by_name: string;
  members_names: { id: number; name: string }[];
  recurrence_display: string;
}

export interface PublicCalendarEvent {
  id: number;
  title: string;
  category: CalendarEventCategory;
  category_display: string;
  color: string;
  description: string;
  start_time: string | null;
  end_time: string | null;
  repeat_monthly: boolean;
  repeat_weekly: boolean;
  weekdays: number[];
  repeat_interval: number;
  repeat_end_date: string | null;
  date: string | null;
  month: number | null;
  day: number | null;
  repeat_monthly_weekday: number | null;
  repeat_monthly_ordinal: number | null;
}

export interface PublicCalendarChurch {
  id: number;
  name: string;
  logo?: string | null;
  slug: string;
  public_links_enabled: boolean;
  theme_color: string;
  phone: string;
  address: {
    street: string;
    number: string;
    neighborhood: string;
    city: string;
    state: string;
    cep: string;
  };
  latitude: number | null;
  longitude: number | null;
}

export interface PublicCalendarPayload {
  church: PublicCalendarChurch;
  events: PublicCalendarEvent[];
}

export interface CalendarPublicLink {
  hash: string;
  url: string;
}

export type EventSource = 'CALENDAR' | 'STANDALONE';
export type EventRegistrationKind = 'MEMBER' | 'EXTERNAL';
export type EventRegistrationSource =
  | 'SEED'
  | 'MANUAL'
  | 'PUBLIC_FORM'
  | 'WALK_IN'
  | 'LEGACY';
export type EventRegistrationStatus = 'ACTIVE' | 'CANCELLED';

export interface Event {
  id: number;
  church: number;
  source: EventSource;
  source_display: string;
  calendar_event: number | null;
  calendar_event_title: string;
  title: string;
  date: string | null;
  start_time: string | null;
  end_time: string | null;
  location: string;
  description: string;
  registration_token: string;
  registration_token_is_active: boolean;
  registration_url: string;
  is_active: boolean;
  registration_count: number;
  checked_count: number;
  checkin_config_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface EventRegistration {
  id: number;
  church: number;
  event: number;
  kind: EventRegistrationKind;
  kind_display: string;
  member: number | null;
  member_name: string;
  name: string;
  display_name: string;
  phone: string;
  email: string;
  code: string;
  card_number: string;
  qr_url: string;
  status: EventRegistrationStatus;
  status_display: string;
  source: EventRegistrationSource;
  source_display: string;
  registered_at: string;
  created_at: string;
  updated_at: string;
}

export interface EventShareLink {
  url: string;
  token: string;
  is_active: boolean;
  event_title: string;
}

export interface PublicEventRegistrationMeta {
  token: string;
  event_id: number;
  event_title: string;
  church_name: string;
  date: string | null;
  start_time: string | null;
  end_time: string | null;
  location: string;
  description: string;
  is_open: boolean;
}

export interface PublicEventRegistrationResult {
  created: boolean;
  already: boolean;
  code: string;
  qr_url: string;
  name: string;
  event_title: string;
}

export type EventCheckinMode = 'PER_DAY' | 'ONCE';

export interface EventCheckinConfig {
  id: number;
  church: number;
  event: number | null;
  checkin_event: number | null;
  event_title: string;
  category_display: string;
  mode: EventCheckinMode;
  checkin_opens_at: string | null;
  checkin_closes_at: string | null;
  generation_start_date: string | null;
  generation_end_date: string | null;
  is_active: boolean;
  session_count: number;
  team_count: number;
  registration_count: number;
  created_at: string;
  updated_at: string;
}

export interface EventCheckinSession {
  id: number;
  config: number;
  event: number | null;
  checkin_event: number | null;
  event_title: string;
  church: number;
  occurrence_date: string;
  token: string;
  token_is_active: boolean;
  opens_at: string | null;
  closes_at: string | null;
  effective_opens_at: string | null;
  effective_closes_at: string | null;
  is_open: boolean;
  checkin_count: number;
  created_at: string;
}

export interface EventCheckinTeamMember {
  id: number;
  config: number;
  church: number;
  member: number;
  member_name: string;
  card_number: string;
  photo: string;
  role: 'LEAD' | 'OPERATOR';
  role_display: string;
  created_at: string;
}

export interface EventCheckinPerson {
  id: number;
  name: string;
  card_number: string;
  photo: string;
  church_name: string;
  status: string;
  kind?: EventRegistrationKind;
  code?: string;
}

export interface EventCheckinRow {
  id: number;
  session: number;
  occurrence_date: string;
  event_id: number;
  event_title: string;
  member: EventCheckinPerson | null;
  person: EventCheckinPerson | null;
  registration: number | null;
  registration_kind: string | null;
  registration_source: string | null;
  code: string | null;
  in_roster: boolean;
  source: 'SCAN' | 'MANUAL';
  source_display: string;
  status: 'CHECKED_IN' | 'CANCELLED';
  status_display: string;
  operator: number | null;
  operator_name: string;
  role_name: string;
  checked_at: string;
  updated_at: string;
}

export interface EventCheckinListParams {
  session?: number;
  date_from?: string;
  date_to?: string;
  status?: 'CHECKED_IN' | 'CANCELLED' | '';
  source?: 'SCAN' | 'MANUAL' | '';
  team_member?: number;
  in_roster?: boolean;
  search?: string;
  ordering?: string;
  page?: number;
  page_size?: number;
}

export interface EventCheckinSummary {
  expected_count: number;
  checked_count: number;
  outside_roster_count: number;
  rate: number;
  by_source: Record<string, number>;
  by_kind?: Record<string, number>;
  by_team: { id: number; name: string; total: number }[];
  by_date: { date: string; total: number }[];
}

export interface PublicEventCheckinSession {
  token: string;
  event_id: number;
  event_title: string;
  church_name: string;
  occurrence_date: string;
  start_time: string | null;
  end_time: string | null;
  mode: EventCheckinMode;
  is_open: boolean;
  team: {
    id: number;
    name: string;
    role: 'LEAD' | 'OPERATOR';
    role_display: string;
  }[];
}

export interface PublicEventCheckinResult {
  valid: boolean;
  result: 'REGISTERED' | 'ALREADY';
  already: boolean;
  in_roster: boolean;
  person: EventCheckinPerson;
  checked_at: string;
}

export interface Tither {
  id: number;
  church: number;
  name: string;
  is_anonymous: boolean;
  created_at: string;
}

export interface TitheRecord {
  id: number;
  tither: number;
  tither_name: string;
  year: number;
  month: number;
  amount: string;
}

export interface MonthlyClosing {
  id: number;
  church: number;
  year: number;
  month: number;
  is_closed: boolean;
  previous_balance: string;
  total_entries: string;
  total_exits: string;
  final_balance: string;
}

export interface MonthlyClosingsResponse {
  year: number;
  grand_total: {
    previous_balance: string;
    total_entries: string;
    total_exits: string;
    final_balance: string;
  };
  months: MonthlyClosing[];
}

export interface MonthlySeriesPoint {
  month: number;
  entries: number;
  exits: number;
  monthly_balance: number;
  cumulative: number;
}

export interface DashboardSummary {
  year: number;
  total_entries: number;
  total_exits: number;
  balance: number;
  series: MonthlySeriesPoint[];
}

export interface Reconciliation {
  year: number;
  month: number;
  status: 'CONCILIADO' | 'DIVERGENTE';
  total_tithe_records: number;
  total_entries_dizimo: number;
  difference: number;
  is_reconciled?: boolean;
  tithers_total?: number;
  entries_tithe_total?: number;
}

export interface TitherMatrixMember {
  id: number;
  name: string;
  is_anonymous: boolean;
  months: (string | null)[];
  total: string;
}

export interface TitherMatrix {
  year: number;
  grand_total: string;
  month_totals: string[];
  members: TitherMatrixMember[];
}

export interface TitheRateio {
  total_dizimos: number;
  percentual_total: number;
  regiao: number;
  fundo_ministerial: number;
  distrito: number;
  evangelismo: number;
  total_remessa_dizimos: number;
}

export interface DepartmentOffer {
  categoria: DepartmentCategory;
  total: number;
  percentual: number;
  remessa: number;
}

export interface Remittance {
  title: string;
  year: number;
  month: number;
  dizimos: TitheRateio;
  ofertas_departamentos: Record<DepartmentCategory, DepartmentOffer>;
  total_remittance_offers: number;
  total_remittance: number;
}

export interface MonthlyBalance {
  year: number;
  month: number;
  total_entries: number;
  total_exits: number;
  balance: number;
}

export interface RegionalReport {
  remittance: Remittance;
  monthly_balance: MonthlyBalance;
  monthly_closing: {
    id: number;
    previous_balance: number;
    total_entries: number;
    total_exits: number;
    final_balance: number;
    is_closed: boolean;
  };
}

export interface ImportResult {
  entries_imported: number;
  exits_imported: number;
  tithers_imported: number;
  tithe_records_imported: number;
  errors: string[];
  errors_by_file?: Record<string, string[]>;
  diagnostics?: { caixa?: ReconciliationItem[]; relatorio?: ReconciliationItem[] };
  existing_entries?: number;
  existing_exits?: number;
  existing_tithe_records?: number;
  dry_run?: boolean;
}

export interface ExistingMonthData {
  year: number;
  month: number;
  entries: number;
  exits: number;
  tithe_records: number;
}

export interface SpreadsheetExpectedColumn {
  key: string;
  label: string;
  required: boolean;
  aliases: string[];
}

export interface SpreadsheetInspection {
  kind: 'entries' | 'exits' | 'tithers';
  headers: string[];
  expected: SpreadsheetExpectedColumn[];
  suggested: Record<string, string>;
  rows: string[][];
}

export interface MemberImportInspection {
  kind: 'members';
  headers: string[];
  expected: SpreadsheetExpectedColumn[];
  suggested: Record<string, string>;
  rows: string[][];
}

export interface MemberImportResult {
  imported: number;
  updated: number;
  skipped: number;
  dry_run: boolean;
  errors: string[];
  rows_by_line: Record<number, [string, number | null]>;
}

export interface ReconciliationItem {
  label: string;
  provided: number;
  expected: number;
  difference: number;
  status: 'OK' | 'DIVERGENTE';
}

export interface DreSummary {
  year: number;
  month: number | null;
  total_revenue: string;
  total_expenses: string;
  net_result: string;
  revenue_by_category: { category: string; label: string; value: string }[];
  expenses_by_nature: { nature: string; label: string; value: string }[];
}

export interface TitherRepeatAudit {
  year: number;
  month: number;
  base_year: number;
  base_month: number;
  base_count: number;
  current_count: number;
  repeated_count: number;
  repeat_percent: string | null;
  threshold: string;
  ok: boolean;
  missing_members: { id: number; name: string }[];
}

export interface ValidationChecks {
  closing: {
    is_closed: boolean;
    previous_balance: string;
    total_entries: string;
    total_exits: string;
    final_balance: string;
  };
  prebenda?: {
    percent: string;
    expected: string;
    recorded: string;
    difference: string;
    tolerance: string;
    ok: boolean;
  };
  tither_repeat: TitherRepeatAudit;
  nature_summary: { nature: string; label: string; value: string }[];
}

export type MonthlyValidationStatus =
  | 'PENDING'
  | 'TREASURY_APPROVED'
  | 'LEADERSHIP_APPROVED'
  | 'REJECTED';

export interface MonthlyValidation {
  id: number;
  church: number;
  year: number;
  month: number;
  status: MonthlyValidationStatus;
  status_display: string;
  note: string;
  approved_by_treasury: number | null;
  treasury_approved_at: string | null;
  approved_by_leadership: number | null;
  leadership_approved_at: string | null;
  rejected_by_treasury: number | null;
  treasury_rejected_at: string | null;
  rejected_by_leadership: number | null;
  leadership_rejected_at: string | null;
  treasury_photo_url: string | null;
  treasury_signature_url: string | null;
  signature_hash: string | null;
  updated_at: string | null;
}

export interface MonthlyValidationResponse {
  year: number;
  month: number;
  checks: ValidationChecks;
  validation: MonthlyValidation | null;
}

export interface PendingChurch {
  id: number;
  name: string;
  church_type: ChurchType;
  church_type_display?: string;
  parent_church: number | null;
  parent_church_name?: string | null;
  is_approved: boolean;
  accounting_category?: string | null;
  pastor_name: string;
  treasurer_name: string;
  phone: string;
  cep: string;
  street: string;
  number: string;
  neighborhood: string;
  city: string;
  state: string;
  latitude: number | null;
  longitude: number | null;
  status: string;
  created_at: string;
  user?: User | null;
  requester_role?: { role: Role; role_display: string } | null;
}

export interface ChurchMembership {
  id: number;
  user_id: number;
  user_email: string;
  user_name: string;
  user_is_active: boolean;
  role: Role;
  role_display: string;
  member_id?: number | null;
  member_name?: string;
  created_at: string;
  can_change_role?: boolean;
  can_remove?: boolean;
}

export interface MembershipPermissionItem {
  code: string;
  module: string;
  module_label: string;
  action_label: string;
  default_allowed: boolean;
  override: boolean | null;
  effective: boolean;
}

export interface MembershipPermissionsResponse {
  membership_id: number;
  user_id: number;
  user_name: string;
  user_email: string;
  role: Role;
  role_display: string;
  permissions: MembershipPermissionItem[];
}


export type MemberStatus = 'ACTIVE' | 'INACTIVE';

export type LifecycleStage =
  | 'VISITOR'
  | 'INTEGRATION'
  | 'ACTIVE'
  | 'ABSENT_CARE'
  | 'TRANSITION';

export type VisitorSlaState = 'green' | 'yellow' | 'red';

export type ChurchEntry =
  | 'ACLAMACAO'
  | 'BATISMO'
  | 'RECONCILIACAO'
  | 'TRANSFERENCIA'
  | 'ECC'
  | 'CONVITE'
  | 'EJC'
  | 'GC'
  | 'OUTRO';

export type MaritalStatus =
  | 'SOLTEIRO'
  | 'CASADO'
  | 'UNIAO_ESTAVEL'
  | 'SEPARADO'
  | 'DIVORCIADO'
  | 'VIUVO';

export type EducationLevel =
  | 'SEM_ESCOLARIDADE'
  | 'FUNDAMENTAL'
  | 'MEDIO_INCOMPLETO'
  | 'MEDIO'
  | 'SUPERIOR_INCOMPLETO'
  | 'SUPERIOR'
  | 'POS_GRADUACAO';

export type Gender = 'M' | 'F';

export type MinisterialRole =
  | 'MEMBRO'
  | 'AUXILIAR'
  | 'DIACONO'
  | 'DIACONISA'
  | 'MISSIONARIO'
  | 'EVANGELISTA'
  | 'PASTOR'
  | 'PASTORA'
  | 'BISPO';

export type AdministrativeRole =
  | 'PRESIDENTE'
  | 'VICE_PRESIDENTE'
  | 'SECRETARIO'
  | 'TESOUREIRO'
  | 'CONSELHO_FISCAL'
  | 'CONSELHO_GERAL'
  | 'SUPERINTENDENTE_NACIONAL'
  | 'SUPERVISOR_REGIONAL'
  | 'DIRETOR'
  | 'COORDENADOR';

export type Kinship =
  | 'CONJUGE'
  | 'PAI'
  | 'MAE'
  | 'FILHO'
  | 'IRMAO'
  | 'AVO'
  | 'NETO'
  | 'OUTRO';

export interface MemberRelative {
  id: number;
  name: string;
  kinship: Kinship;
  birth_date: string | null;
  phone: string;
  is_guardian?: boolean;
  linked_member?: number | null;
  linked_member_name?: string;
  linked_reciprocal_kinship?: string | null;
}

export interface MinistryArea {
  id: number;
  church: number;
  name: string;
  image?: string | null;
  created_at: string;
}

export type RegistrationIssueCode =
  | 'name_duplicate'
  | 'cpf_duplicate'
  | 'rg_duplicate'
  | 'phone_duplicate'
  | 'missing_fields'
  | 'phone_missing'
  | 'photo_missing'
  | 'location_missing'
  | 'ministry_area_missing'
  | 'father_not_registered'
  | 'mother_not_registered'
  | 'relative_not_registered'
  | 'name_exists'
  | 'cpf_exists'
  | 'email_exists'
  | 'father_without_registration'
  | 'mother_without_registration'
  | 'relatives_without_registration';

export type RegistrationIssueSeverity = 'critical' | 'alert';

export interface RegistrationAnalysisMatch {
  id: number;
  name: string;
  card_number: string | null;
}

export interface RegistrationIssue {
  code: RegistrationIssueCode;
  severity: RegistrationIssueSeverity;
  fields?: string[];
  names?: string[];
  matches?: RegistrationAnalysisMatch[];
}

export interface RegistrationAnalysis {
  has_issues: boolean;
  has_critical: boolean;
  issues: RegistrationIssue[];
}

export interface Member {
  id: number;
  church: number;
  name: string;
  phone: string;
  email: string;
  birth_date: string | null;
  baptism_date: string | null;
  cpf: string;
  rg: string;
  born_in_city: string;
  born_in_state: string;
  profession: string;
  gender?: Gender | '';
  gender_display?: string;
  ministerial_role?: MinisterialRole | '';
  ministerial_role_display?: string;
  administrative_role?: AdministrativeRole | '';
  administrative_role_display?: string;
  is_leader?: boolean;
  leader_area?: number | null;
  leader_area_name?: string;
  leader_area_other?: string;
  education_level: EducationLevel | '';
  education_level_display: string;
  marital_status: MaritalStatus | '';
  marital_status_display: string;
  marriage_date: string | null;
  father_name: string;
  mother_name: string;
  card_number: string | null;
  card_physical_received: boolean;
  card_digital_sent: boolean;
  card_digital_received: boolean;
  card_digital_ever_sent?: boolean;
  card_digital_needs_resend?: boolean;
  card_digital_changed_fields?: string[];
  card_digital_info_fields?: string[];
  card_digital_needs_resend_at?: string | null;
  card_digital_info_changed_at?: string | null;
  card_digital_state?:
    | 'NEVER_SENT'
    | 'AWAITING_SEND'
    | 'SENT'
    | 'RECEIVED'
    | 'NEEDS_RESEND'
    | 'BLOCKED';
  card_link_blocked?: boolean;
  church_entry: ChurchEntry | '';
  church_entry_display: string;
  church_entry_other: string;
  ministry_areas: number[];
  ministry_areas_display: MinistryArea[];
  photo: string | null;
  photo_position_x?: number;
  photo_position_y?: number;
  status: MemberStatus;
  status_display: string;
  lifecycle_stage?: LifecycleStage;
  lifecycle_stage_display?: string;
  last_contact_at?: string | null;
  notes: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
  cep: string;
  latitude?: number | null;
  longitude?: number | null;
  location_source?: 'UNKNOWN' | 'MANUAL' | 'GEOCODED';
  geocode_status?: 'PENDING' | 'FOUND' | 'NOT_FOUND' | 'ERROR';
  geocoded_at?: string | null;
  relatives: MemberRelative[];
  how_known?: string;
  wants_visit?: boolean;
  public_hash?: string | null;
  qr_hash?: string | null;
  discipler?: number | null;
  discipler_name?: string;
  discipler_phone?: string;
  discipler_photo?: string | null;
  discipler_is_sentinel?: boolean;
  discipler_assigned_at?: string | null;
  source_hash?: string;
  user?: number | null;
  user_email?: string;
  stage_entered_at?: string | null;
  sla_state?: VisitorSlaState | null;
  sla_days_waiting?: number | null;
  analysis?: RegistrationAnalysis;
  created_at: string;
  updated_at: string;
}

export interface MemberLocationMember {
  id: number;
  name: string;
  phone?: string;
  card_number?: string | null;
  status: MemberStatus;
  status_display: string;
  address: string;
  location_source?: 'manual' | 'geocoded';
  geocode_status?: 'PENDING' | 'FOUND' | 'NOT_FOUND' | 'ERROR';
  reason?: 'no_address' | 'not_found' | 'pending' | 'error' | 'quota';
}

export interface ChurchLocationMissing {
  id: 'church';
  kind: 'church';
  name: string;
  status: MemberStatus;
  status_display: string;
  address: string;
  reason?: 'no_address' | 'pending' | 'not_found' | 'error' | 'quota';
}

export type MemberLocationMissingItem =
  | (MemberLocationMember & { kind?: 'member' })
  | ChurchLocationMissing;

export interface MemberLocationPoint {
  key: string;
  latitude: number;
  longitude: number;
  address: string;
  source?: 'manual' | 'geocoded' | 'mixed';
  members: MemberLocationMember[];
}

export interface MemberLocationsPayload {
  church: {
    id: number;
    name: string;
    latitude?: number | null;
    longitude?: number | null;
    address: string;
  };
  points: MemberLocationPoint[];
  missing: MemberLocationMissingItem[];
  counts: {
    members: number;
    points: number;
    missing: number;
    geocoded: number;
    withAddress: number;
    pending: number;
    ready: boolean;
  };
}

export type MemberGeocodeStatus =
  | 'located'
  | 'already_located'
  | 'not_found'
  | 'no_address'
  | 'error';

export interface MemberGeocodeResult {
  id: number | 'church';
  status: MemberGeocodeStatus;
  latitude?: number | null;
  longitude?: number | null;
}

export interface MemberGeocodeBatchPayload {
  results: MemberGeocodeResult[];
  counts: Record<MemberGeocodeStatus, number>;
}

export interface PublicVisitorMeta {
  church_name: string;
  church_city: string;
  church_state: string;
}

export interface PublicVisitorPayload {
  name: string;
  phone: string;
  how_known?: string;
  wants_visit?: boolean;
  cep?: string;
  street?: string;
  number?: string;
  complement?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
}

export interface DiscipleOption {
  id: number;
  name: string;
  photo: string | null;
}

export interface PublicQrValidation {
  valid: boolean;
  subject: {
    display_name: string;
    status: MemberStatus;
    church_name: string;
    card_number: string;
    valid_until: string | null;
  };
}

export interface MemberQrRegenerateResponse {
  hash: string;
  code: string;
  url: string;
}

export interface PublicFormPrefillRelative {
  name: string;
  kinship: Kinship | '';
  birth_date: string | null;
  phone: string;
}

export interface PublicFormPrefill {
  name: string;
  phone: string;
  email: string;
  birth_date: string | null;
  baptism_date: string | null;
  cpf: string;
  rg: string;
  born_in_city: string;
  born_in_state: string;
  profession: string;
  gender: Gender | '';
  ministerial_role?: MinisterialRole | '';
  administrative_role?: AdministrativeRole | '';
  is_leader: boolean;
  leader_area: number | null;
  leader_area_other: string;
  education_level: string | null;
  marital_status: string | null;
  marriage_date: string | null;
  father_name: string;
  mother_name: string;
  church_entry: string | null;
  church_entry_other: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
  cep: string;
  latitude: number | null;
  longitude: number | null;
  location_source: 'UNKNOWN' | 'MANUAL' | 'GEOCODED';
  geocode_status?: 'PENDING' | 'FOUND' | 'NOT_FOUND' | 'ERROR';
  notes: string;
  photo: string | null;
  relatives: PublicFormPrefillRelative[];
}

export interface PublicFormMeta {
  type: 'member' | 'candidate';
  mode: 'member' | 'completion' | 'candidate';
  church_name: string;
  church_city: string;
  church_state: string;
  church_phone: string;
  card_config: CardConfig;
  church_contact: {
    cnpj: string;
    pastor_name: string;
    phone: string;
    street: string;
    number: string;
    neighborhood: string;
    city: string;
    state: string;
  };
  leader_area_options: { id: number; name: string }[];
  member_name?: string | null;
  card_number?: string | null;
  qr_hash?: string | null;
  prefill?: PublicFormPrefill | null;
}

export interface PublicFormCompletionLink {
  hash: string;
  url: string;
}

export interface PublicSubmissionResult {
  id: number;
  status: string;
  mode?: 'member' | 'completion' | 'candidate';
}

export type MemberSubmissionStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface MemberSubmissionData {
  name: string;
  phone: string;
  email: string;
  birth_date: string | null;
  baptism_date: string | null;
  cpf: string;
  rg: string;
  born_in_city: string;
  born_in_state: string;
  profession: string;
  gender: Gender | '';
  ministerial_role: MinisterialRole | '';
  administrative_role: AdministrativeRole | '';
  is_leader: boolean;
  leader_area: number | null;
  leader_area_other: string;
  education_level: string;
  marital_status: string;
  marriage_date: string | null;
  father_name: string;
  mother_name: string;
  church_entry: string;
  church_entry_other: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
  cep: string;
  latitude: number | null;
  longitude: number | null;
  location_source: 'UNKNOWN' | 'MANUAL' | 'GEOCODED';
  photo: string;
  photo_removed?: boolean;
  relatives: {
    name: string;
    kinship: Kinship | '';
    birth_date: string | null;
    phone: string;
  }[];
  notes: string;
}

export interface MemberSubmission {
  id: number;
  church: number;
  member: number | null;
  member_name: string | null;
  member_card_number: string | null;
  source_hash: string;
  data: Partial<MemberSubmissionData>;
  status: MemberSubmissionStatus;
  status_display: string;
  reviewed_by: number | null;
  reviewed_by_name: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
  reviewed_at: string | null;
  analysis?: RegistrationAnalysis;
}

export interface AccountingCategoryOption {
  value: string;
  label: string;
}

export type AppAlertType =
  | 'birthday_today'
  | 'birthday_upcoming'
  | 'card_validity_soon'
  | 'card_validity_expired'
  | 'card_link_blocked'
  | 'card_config_changed'
  | 'card_member_changed'
  | 'card_config_info_changed'
  | 'loan_return_today'
  | 'loan_return_soon'
  | 'loan_return_overdue'
  | 'library_loan_return_today'
  | 'library_loan_return_soon'
  | 'library_loan_return_overdue'
  | 'visitor_sla_critical'
  | 'visitor_unassigned';

export interface AppAlert {
  type: AppAlertType;
  member_id?: number;
  member_name?: string;
  loan_id?: number;
  link_id?: number;
  recipient_phone_masked?: string;
  changed_fields?: string[];
  count?: number;
  item_id?: number;
  item_name?: string;
  borrower_name?: string;
  waiting_days?: number;
  discipler_id?: number;
  discipler_name?: string;
  discipler_phone?: string;
  date: string;
}

export interface AlertsResponse {
  alerts: AppAlert[];
  generated_at: string;
}

export interface StorageLocation {
  id: number;
  church: number;
  name: string;
  created_at: string;
}

export interface MaterialItemCurrentLoan {
  loan_id: number;
  borrower_display: string;
  borrowed_at: string;
  expected_return: string;
}

export interface MaterialItem {
  id: number;
  church: number;
  name: string;
  description: string;
  location: number | null;
  location_name: string | null;
  photo?: string | null;
  manual?: string | null;
  current_loan: MaterialItemCurrentLoan | null;
  created_at: string;
  updated_at: string;
}

export type LoanStatus = 'active' | 'overdue' | 'returned';

export interface Loan {
  id: number;
  church: number;
  item: number;
  item_name: string;
  member: number | null;
  member_name: string | null;
  member_phone: string | null;
  borrower_name: string;
  borrower_phone: string;
  borrower_display: string;
  contact_phone: string | null;
  whatsapp_url: string | null;
  borrowed_at: string;
  expected_return: string;
  returned_at: string | null;
  status: LoanStatus;
  notes: string;
  created_by_name: string | null;
  created_at: string;
  updated_at: string;
}

export type MemberTransferStatus = 'PENDING' | 'RECEIVED' | 'CANCELED';

export interface MemberTransfer {
  id: number;
  source_church: number;
  source_church_name: string;
  source_member: number;
  target_church: number;
  target_church_name: string;
  status: MemberTransferStatus;
  status_display: string;
  issued_at: string;
  received_at: string | null;
  member_name: string;
  member_cpf: string;
  member_rg: string;
  member_birth_date: string | null;
  member_baptism_date: string | null;
  member_phone: string;
  member_email: string;
  member_profession: string;
  member_father_name: string;
  member_mother_name: string;
  member_street: string;
  member_number: string;
  member_complement: string;
  member_neighborhood: string;
  member_city: string;
  member_state: string;
  member_cep: string;
  member_notes: string;
}

export interface TransferTargetChurch {
  id: number;
  name: string;
  city: string;
  state: string;
}

export type MemberDocumentType =
  | 'RESIDENCE_PROOF'
  | 'OTHER';

export interface MemberDocument {
  id: number;
  member: number;
  doc_type: MemberDocumentType;
  doc_type_display: string;
  file_name: string;
  notes: string;
  uploaded_by: number | null;
  uploaded_by_name: string;
  uploaded_at: string;
}

export interface Shelf {
  id: number;
  church: number;
  name: string;
  code: string;
  room: string;
  bookcase: string;
  shelf: string;
  notes: string;
  is_active: boolean;
  books_count: number;
  created_at: string;
  updated_at: string;
}

export type BookAvailability = 'available' | 'loaned' | 'unavailable';
export type BookCondition = 'NEW' | 'GOOD' | 'DAMAGED' | 'LOST' | 'DISCARDED';

export interface Book {
  id: number;
  church: number;
  shelf: number | null;
  shelf_name: string;
  shelf_label: string;
  shelf_position: number | null;
  title: string;
  subtitle: string;
  authors: string;
  isbn: string;
  isbn_display: string;
  copy_code: string;
  publisher: string;
  edition: string;
  publication_year: number | null;
  language: string;
  pages: number | null;
  subject: string;
  acquired_at: string | null;
  acquisition_source: string;
  value: string | null;
  classification: string;
  cutter: string;
  call_number: string;
  cover: string | null;
  cover_url: string | null;
  condition: BookCondition;
  condition_display: string;
  availability: BookAvailability;
  notes: string;
  current_loan: {
    loan_id: number;
    borrower_display: string;
    borrowed_at: string;
    expected_return: string;
  } | null;
  created_at: string;
  updated_at: string;
}

export type BookLoanStatus = 'active' | 'overdue' | 'returned';

export interface BookLoan {
  id: number;
  book: number;
  book_title: string;
  book_isbn: string;
  book_call_number: string;
  member: number | null;
  member_name: string | null;
  borrower_name: string;
  borrower_phone: string;
  borrower_display: string;
  contact_phone: string | null;
  whatsapp_url: string | null;
  borrowed_at: string;
  expected_return: string;
  returned_at: string | null;
  status: BookLoanStatus;
  notes: string;
  created_by_name: string | null;
  returned_by_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface LibraryPublicLink {
  hash: string;
  url: string;
}

export interface LibraryPublicBook {
  title: string;
  authors: string;
  isbn: string;
  isbn_display: string;
  publisher: string;
  edition: string;
  publication_year: number | null;
  classification: string;
  cutter: string;
  call_number: string;
  shelf_label: string;
  availability: BookAvailability;
}

export interface LibraryPublicCatalogResponse {
  count: number;
  next: string | null;
  previous: string | null;
  church_name: string;
  results: LibraryPublicBook[];
}

export interface ShelfPayload {
  name: string;
  code: string;
  room?: string;
  bookcase?: string;
  shelf?: string;
  notes?: string;
  is_active?: boolean;
}

export interface BookPayload {
  shelf?: number | null;
  shelf_position?: number | null;
  title: string;
  subtitle?: string;
  authors: string;
  isbn?: string;
  copy_code?: string;
  publisher?: string;
  edition?: string;
  publication_year?: number | null;
  language?: string;
  pages?: number | null;
  subject?: string;
  acquired_at?: string | null;
  acquisition_source?: string;
  value?: string | number | null;
  classification?: string;
  cutter?: string;
  cover?: File | null;
  condition?: BookCondition;
  notes?: string;
}

export interface BookLoanPayload {
  book: number;
  member?: number | null;
  borrower_name?: string;
  borrower_phone?: string;
  borrowed_at: string;
  expected_return: string;
  notes?: string;
}

export interface SuggestOrderPayload {
  shelf?: number | null;
  classification?: string;
  cutter?: string;
  authors?: string;
  title?: string;
  subject?: string;
}

export interface SuggestOrderResponse {
  classification: string;
  cutter: string;
  call_number: string;
  shelf: number | null;
  shelf_name: string;
  shelf_position: number | null;
  reason: string;
  natural_sort_key: string;
}

export interface BirthdayMember {
  id: number;
  name: string;
  birth_date: string;
  day: number;
  age: number | null;
  phone: string;
  email: string;
}

export interface ResponsibleUserPayload {
  user_id?: number;
  email?: string;
  name?: string;
  role: Role;
}

export type WorshipServiceType =
  | 'CELEBRACAO'
  | 'DOUTRINA'
  | 'ORACAO'
  | 'VIGILIA'
  | 'CEIA'
  | 'ESCOLA_BIBLICA'
  | 'JOVENS'
  | 'OUTRO';

export interface WorshipService {
  id: number;
  church: number;
  date: string;
  time: string | null;
  service_type: WorshipServiceType;
  service_type_display: string;
  presider: string;
  preacher: string;
  theme: string;
  scripture: string;
  visitors: number;
  conversions: number;
  offering: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export type MeetingType =
  | 'ASSEMBLEIA_GERAL'
  | 'ASSEMBLEIA_EXTRAORDINARIA'
  | 'DIRETORIA'
  | 'CONSELHO'
  | 'OUTRO';

export interface ChurchMinutes {
  id: number;
  church: number;
  title: string;
  meeting_type: MeetingType;
  meeting_type_display: string;
  meeting_date: string;
  location: string;
  recorder: string;
  participants: string;
  content: string;
  pdf: string | null;
  pdf_name: string | null;
  public_hash: string;
  created_by: number | null;
  created_at: string;
  updated_at: string;
}

export interface PublicMinutesPayload {
  id: number;
  title: string;
  meeting_type: MeetingType;
  meeting_type_display: string;
  meeting_date: string;
  location: string;
  recorder: string;
  participants: string;
  content: string;
  has_pdf: boolean;
  church: {
    id: number;
    name: string;
    city: string;
    state: string;
  };
  created_at: string;
}

export type FolderCultoTipo = 'MENSAL' | 'SEMANAL';

export type FolderFontKey = '' | 'sans' | 'serif' | 'mono' | 'condensed';

export interface FolderTextStyle {
  font?: FolderFontKey;
  size?: number;
  color?: string;
}

export interface FolderBackgroundDesign {
  enabled?: boolean;
  color?: string;
  imageEnabled?: boolean;
  transparency?: number;
  opacity?: number;
  grayscale?: boolean;
}

export interface FolderClassicCoverDesign {
  showHeader?: boolean;
  showFooter?: boolean;
  showLogo?: boolean;
  logoX?: number;
  logoY?: number;
  logoWidth?: number;
  titleX?: number;
  titleY?: number;
  titleWidth?: number;
  subtitleX?: number;
  subtitleY?: number;
  subtitleWidth?: number;
  background?: FolderBackgroundDesign;
  title?: FolderTextStyle;
  subtitle?: FolderTextStyle;
}

export interface FolderPageDesign {
  background?: FolderBackgroundDesign;
}

export type FolderStyleableBlock =
  | 'mensagem_pastoral'
  | 'avisos'
  | 'aniversariantes'
  | 'programacao'
  | 'agenda';

export type FolderBlockStyles = Partial<
  Record<FolderStyleableBlock, FolderTextStyle>
>;

export interface FolderDesign {
  classicCover?: FolderClassicCoverDesign;
  page?: FolderPageDesign;
  blockStyles?: FolderBlockStyles;
}

export type FolderCultoServiceType =
  | 'CELEBRACAO'
  | 'DOUTRINA'
  | 'ORACAO'
  | 'VIGILIA'
  | 'CEIA'
  | 'ESCOLA_BIBLICA'
  | 'JOVENS'
  | 'OUTRO';

export interface FolderCultoProgramacaoItem {
  time?: string;
  label: string;
}

export interface FolderCultoAnuncioItem {
  title: string;
  text: string;
  highlight?: boolean;
}

export interface FolderCultoAniversarianteItem {
  id?: number | null;
  name: string;
  day: number;
  month: number;
  age?: number | null;
  phone?: string;
}

export interface FolderQrItem {
  enabled: boolean;
  url: string;
}

export interface FolderCultoQr {
  visita: FolderQrItem;
  oracao: FolderQrItem;
  agenda: FolderQrItem;
  cadastro: FolderQrItem;
}

export type FolderBlockKey =
  | 'programacao'
  | 'agenda'
  | 'avisos'
  | 'aniversariantes'
  | 'oracao'
  | 'anotacoes'
  | 'ficha_visitante'
  | 'cadastro'
  | 'dizimos'
  | 'links'
  | 'social'
  | 'contatos';

export type FolderBlocks = Record<FolderBlockKey, boolean>;

export interface FolderCultoRow {
  id: number;
  service_type: FolderCultoServiceType;
  service_type_display: string;
  date: string;
  start_time: string | null;
  end_time: string | null;
  title: string;
  preacher: string;
  sort_order: number;
}

export interface FolderCulto {
  id: number;
  church: number;
  tipo: FolderCultoTipo;
  tipo_display: string;
  title: string;
  subtitle: string;
  service_type: FolderCultoServiceType | '';
  service_type_display: string;
  versiculo: string;
  cover_template: number;
  cover_template_display: string;
  theme_color: string;
  background_color: string;
  cover_font: string;
  cover_show_time: boolean;
  cover_time: string;
  design: FolderDesign;
  cover_logo: string | null;
  cover_bg_image: string | null;
  page_bg_image: string | null;
  mensagem_pastoral: string;
  article_title: string;
  reference_start: string;
  reference_end: string;
  programacao: FolderCultoProgramacaoItem[];
  anuncios: FolderCultoAnuncioItem[];
  aniversariantes: FolderCultoAniversarianteItem[];
  qr: FolderCultoQr;
  social: Record<string, boolean>;
  blocks: FolderBlocks;
  block_order: FolderBlockKey[];
  rows: FolderCultoRow[];
  public_hash: string | null;
  public_url: string;
  default_qr: Record<string, FolderQrItem>;
  created_by: number | null;
  created_by_name: string;
  updated_by_name: string;
  created_at: string;
  updated_at: string;
}

export interface PublicFolderChurch {
  id: number;
  slug: string;
  name: string;
  city: string;
  state: string;
  neighborhood: string;
  street?: string | null;
  number?: string | null;
  logo: string | null;
  theme_color: string;
  phone: string;
  default_pix_key: string;
  default_pix_type: string;
}

export interface TrifoldLink {
  title: string;
  link_type: string;
  url: string;
  whatsapp_number?: string | null;
}

export interface TrifoldChurch {
  name?: string;
  logo?: string | null;
  phone?: string;
  city?: string;
  state?: string;
  street?: string;
  number?: string;
  neighborhood?: string;
  theme_color?: string;
  slug?: string;
  default_pix_key?: string | null;
  default_pix_type?: string | null;
  links?: TrifoldLink[];
}

export type ChurchLinkType =
  | 'CUSTOM'
  | 'PIX'
  | 'WHATSAPP'
  | 'YOUTUBE'
  | 'MAPS'
  | 'INSTAGRAM'
  | 'CALENDAR'
  | 'MEMBERSHIP'
  | 'PRAYER'
  | 'VISITOR'
  | 'GROWTH_GROUPS';

export type ChurchPixAmountMode = 'OPEN' | 'FIXED' | 'GRID';

export interface ChurchPublicLink {
  id: number;
  church: number;
  title: string;
  description?: string;
  link_type: ChurchLinkType;
  link_type_display: string;
  url: string;
  pix_key?: string | null;
  pix_type?: string | null;
  pix_amount_mode?: ChurchPixAmountMode | null;
  pix_fixed_amount?: string | number | null;
  pix_grid_amounts?: number[] | null;
  pix_open_amount?: boolean;
  whatsapp_number?: string;
  address_cep?: string;
  address_street?: string;
  address_number?: string;
  address_neighborhood?: string;
  address_city?: string;
  address_state?: string;
  icon_key: string | null;
  order: number;
  is_active: boolean;
  highlight: boolean;
  click_count: number;
  created_at: string;
  updated_at: string;
}

export interface ChurchLinksConfig {
  slug: string;
  public_links_enabled: boolean;
  theme_color: string;
  default_pix_key: string | null;
  default_pix_type: string | null;
}

export interface PublicChurchLinkRowBase {
  title: string;
  link_type: ChurchLinkType;
  url: string;
  icon_key: string | null;
  highlight: boolean;
}

export interface PublicChurchLink extends PublicChurchLinkRowBase {
  id: number;
  description?: string;
  address?: string;
  link_type_display: string;
  pix_key?: string | null;
  pix_type?: string | null;
  pix_amount_mode?: ChurchPixAmountMode | null;
  pix_fixed_amount?: string | number | null;
  pix_grid_amounts?: number[] | null;
  pix_open_amount?: boolean;
}

export interface PublicChurchLinkSystem extends PublicChurchLinkRowBase {}

export interface PublicChurchLinksPayload {
  church: {
    id: number;
    slug: string;
    name: string;
    city: string;
    state: string;
    neighborhood?: string | null;
    theme_color: string;
    logo?: string | null;
  };
  system_links: PublicChurchLinkSystem[];
  links: PublicChurchLink[];
}

export type GrowthGroupWeekday = 0 | 1 | 2 | 4;

export type GrowthGroupCategory =
  | 'ADULTS'
  | 'YOUTH'
  | 'TEENS'
  | 'WOMEN'
  | 'MEN'
  | 'MIXED';

export const GROWTH_GROUP_WEEKDAYS: GrowthGroupWeekday[] = [0, 1, 2, 4];

export interface GrowthGroup {
  id: number;
  church: number;
  name: string;
  leader: number;
  leader_name: string;
  host: number | null;
  host_name: string | null;
  weekday: GrowthGroupWeekday;
  weekday_display: string;
  time: string | null;
  cep: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
  address: string;
  radius_meters: number;
  category: GrowthGroupCategory;
  category_display: string;
  is_full: boolean;
  latitude: number | null;
  longitude: number | null;
  is_active: boolean;
  member_count: number;
  created_by: number | null;
  created_at: string;
  updated_at: string;
}

export interface GrowthGroupMapPoint {
  id: number;
  name: string;
  leader_name: string;
  weekday_display: string;
  time: string | null;
  category_display: string;
  address: string;
  radius_meters: number;
  latitude: number;
  longitude: number;
  member_count: number;
}

export interface GrowthGroupMapMissing {
  id: number;
  name: string;
  address: string;
  reason: 'no_coordinates' | 'no_radius';
}

export interface GrowthGroupMapLayer {
  points: GrowthGroupMapPoint[];
  missing: GrowthGroupMapMissing[];
}

export interface GrowthGroupPayload {
  name: string;
  leader: number | null;
  host?: number | null;
  weekday: GrowthGroupWeekday | null;
  time: string;
  cep: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
  radius_meters: number;
  category: GrowthGroupCategory;
  is_full: boolean;
  latitude?: number | null;
  longitude?: number | null;
  is_active: boolean;
}

  export interface GrowthGroupStats {
    total_active: number;
    total_leaders: number;
    most_frequent_day: number | null;
    coverage: number;
    overlap_count: number;
    overlap_ids: number[];
    total_members: number;
  }

export type GCMediaType = 'PDF' | 'IMAGE' | 'VIDEO' | 'YOUTUBE';
export type GCMaterialCategory = 'ESTUDO_SEMANAL' | 'QUEBRA_GELO' | 'TREINAMENTO_LIDERES' | 'DIVULGACAO' | 'PALAVRA_VIDEO_CURTO';

export interface GrowthGroupMaterial {
  id: number;
  church: number;
  title: string;
  description: string;
  category: GCMaterialCategory;
  category_display: string;
  media_type: GCMediaType;
  media_type_display: string;
  file: string | null;
  file_url: string;
  youtube_url: string;
  youtube_id: string;
  youtube_embed_url: string;
  original_name: string;
  mime_type: string;
  size: number;
  publico: boolean;
  public_code: string;
  public_url: string;
  is_active: boolean;
  created_by: number | null;
  created_by_name: string;
  created_at: string;
  updated_at: string;
}

export interface GrowthGroupMeetingAttendance {
  id?: number;
  member: number | null;
  member_name?: string;
  person_name: string;
  is_visitor: boolean;
  present: boolean;
}

export interface GrowthGroupMeetingReport {
  id: number;
  church: number;
  group: number;
  group_name: string;
  meeting_date: string;
  status: 'REALIZADO' | 'CANCELADO';
  topic: string;
  notes: string;
  prayer_requests: string;
  visitors_count: number;
  photo: string | null;
  photo_url: string;
  leader_member: number | null;
  leader_name: string;
  attendances: GrowthGroupMeetingAttendance[];
  present_count: number;
  visitors_registered: number;
  created_at: string;
  updated_at: string;
}

export interface GCNotice {
  id: number;
  church: number;
  title: string;
  message: string;
  priority: 'NORMAL' | 'IMPORTANTE' | 'URGENTE';
  pinned: boolean;
  expires_at: string | null;
  link_url: string;
  link_label: string;
  is_active: boolean;
  created_by_name: string;
  read_count: number;
  my_read: boolean;
  created_at: string;
  updated_at: string;
}


  export type MemberInviteStatus =
    | 'ACTIVE'
    | 'DISABLED'
    | 'EXPIRED'
    | 'EXHAUSTED';

  export interface MemberInvite {
    id: number;
    church: number;
    inviter: number;
    inviter_name: string;
    token: string;
    path: string;
    label: string;
    is_active: boolean;
    status: MemberInviteStatus;
    max_uses: number | null;
    remaining_uses: number | null;
    uses_count: number;
    expires_at: string | null;
    created_at: string;
    updated_at: string;
  }

  export interface PublicInviteMeta {
    church_name: string;
    church_city: string;
    church_state: string;
    church_phone: string;
    inviter_name: string;
    inviter_photo: string | null;
    status: MemberInviteStatus;
  }

  export interface PublicInviteSignupResult {
    member_id: number;
    inviter_name: string;
    church_name: string;
  }

  export type GrowthGroupMembershipStatus = 'ACTIVE' | 'LEFT';

  export interface GrowthGroupMembership {
    id: number;
    group: number;
    group_name: string;
    member: number | null;
    member_name: string;
    guest_name?: string;
    guest_birth_date?: string | null;
    is_guest?: boolean;
    display_name?: string;
    status: GrowthGroupMembershipStatus;
    status_display: string;
    joined_at: string;
    left_at: string | null;
    created_at: string;
    updated_at: string;
  }

export type PastoralVisitType =
  | 'ROUTINE'
  | 'ILLNESS'
  | 'BEREAVEMENT'
  | 'NEW_CONVERT'
  | 'SOCIAL_AID'
  | 'SPECIAL';

export type PastoralVisitStatus = 'PLANNED' | 'COMPLETED' | 'CANCELLED';

export type PrayerRequestCategory =
  | 'HEALTH'
  | 'FAMILY'
  | 'SPIRITUAL'
  | 'FINANCIAL'
  | 'GRIEF'
  | 'THANKSGIVING'
  | 'OTHER';

export type PrayerRequestStatus =
  | 'PENDING'
  | 'PRAYING'
  | 'VISIT_SCHEDULED'
  | 'ANSWERED'
  | 'ARCHIVED';

export type PrayerRequestPreferredPeriod = 'ANY' | 'MORNING' | 'AFTERNOON' | 'NIGHT';

export interface PrayerRequestAssignee {
  id: number;
  name: string;
  role: string;
}

export interface PrayerRequest {
  id: number;
  church: number;
  requester_name: string;
  requester_phone: string;
  is_anonymous: boolean;
  category: PrayerRequestCategory;
  category_display: string;
  description: string;
  wants_visit: boolean;
  cep: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
  preferred_period: PrayerRequestPreferredPeriod;
  preferred_period_display: string;
  status: PrayerRequestStatus;
  status_display: string;
  assigned_to: number | null;
  assigned_to_name: string;
  pastoral_notes: string;
  whatsapp_url: string | null;
  elapsed_days: number;
  created_at: string;
}

export interface PrayerRequestPayload {
  requester_name?: string;
  requester_phone?: string;
  is_anonymous?: boolean;
  category: PrayerRequestCategory;
  description: string;
  wants_visit?: boolean;
  cep?: string;
  street?: string;
  number?: string;
  complement?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  preferred_period?: PrayerRequestPreferredPeriod;
  status?: PrayerRequestStatus;
  assigned_to?: number | null;
  pastoral_notes?: string;
}

export interface PrayerRequestPublicPayload {
  requester_name?: string;
  requester_phone?: string;
  is_anonymous?: boolean;
  category: PrayerRequestCategory;
  description: string;
  wants_visit?: boolean;
  cep?: string;
  street?: string;
  number?: string;
  complement?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  preferred_period?: PrayerRequestPreferredPeriod;
}

export type PrayerVisitPreparedPayload = { id: number; url: string; phone: string };

export interface PastoralVisit {
  id: number;
  church: number;
  member: number | null;
  member_name: string;
  member_phone: string;
  member_whatsapp_url: string | null;
  target_name: string;
  target_phone: string;
  visit_type: PastoralVisitType;
  visit_type_display: string;
  status: PastoralVisitStatus;
  status_display: string;
  competence_year: number;
  competence_month: number;
  scheduled_date: string;
  completed_at: string | null;
  visited_by: string;
  notes: string;
  needs_followup: boolean;
  cep: string;
  street: string;
  number: string;
  neighborhood: string;
  city: string;
  state: string;
  full_address: string;
  latitude: number | null;
  longitude: number | null;
  maps_url: string | null;
  prayer_request: number | null;
  prayer_request_requester_name: string;
  created_by: number | null;
  created_at: string;
  updated_at: string;
}

export interface PastoralVisitPayload {
  member?: number | null;
  target_name?: string;
  target_phone?: string;
  visit_type: PastoralVisitType;
  competence_year: number;
  competence_month: number;
  scheduled_date: string;
  cep?: string;
  street?: string;
  number?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  latitude?: number | null;
  longitude?: number | null;
  needs_followup?: boolean;
  prayer_request?: number | null;
}

export interface PastoralVisitCompletePayload {
  completed_at?: string;
  visited_by?: string;
  notes?: string;
  needs_followup?: boolean;
}

export interface PastoralVisitSummary {
  year: number;
  month: number;
  total: number;
  planned: number;
  completed: number;
  cancelled: number;
  needs_followup: number;
  top_neighborhoods: { neighborhood: string; count: number }[];
}

export type MessageTemplateCategory =
  | 'BIRTHDAY'
  | 'WELCOME'
  | 'CARE'
  | 'VERSE'
  | 'CARD_EXPIRING'
  | 'DISCIPLER_REMINDER'
  | 'EBD_CLASS_ANNOUNCEMENT'
  | 'EBD_ABSENCE_RESCUE'
  | 'EBD_BIRTHDAY'
  | 'CUSTOM';

export interface MessageTemplate {
  id: number;
  church: number;
  title: string;
  category: MessageTemplateCategory;
  category_display: string;
  content: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PreparedWhatsApp {
  member_id: number;
  whatsapp_url: string;
  formatted_message: string;
}

export interface SecretaryActionItem {
  member_id: number;
  name: string;
  photo: string | null;
  photo_position_x?: number;
  photo_position_y?: number;
  phone: string;
  lifecycle_stage: LifecycleStage | string;
  category_hint: MessageTemplateCategory;
}

export interface SecretaryActions {
  generated_at: string;
  birthdays_today: SecretaryActionItem[];
  absent_pending_contact: SecretaryActionItem[];
  new_visitors: SecretaryActionItem[];
  cards_expiring: SecretaryActionItem[];
}

export type CertificateType =
  | 'BAPTISM'
  | 'CHILD_PRESENTATION'
  | 'MEMBERSHIP_COURSE'
  | 'CUSTOM';

export type CertificateLayoutMode =
  | 'SYSTEM_DEFAULT'
  | 'CUSTOM_IMAGE'
  | 'BASE_PDF';

export type CertificateFieldKey =
  | 'recipient_name'
  | 'event_date'
  | 'church_name'
  | 'officiant_name'
  | 'parents_names'
  | 'scripture_verse'
  | 'custom_text'
  | 'registry_info'
  | 'certificate_number';

export interface CertificateFieldLayout {
  enabled: boolean;
  x: number;
  y: number;
  font_size: number;
  font_weight: '400' | '600' | '700';
  align: 'left' | 'center' | 'right';
  color: string;
}

export interface CertificateTemplate {
  id: number;
  church: number;
  name: string;
  certificate_type: CertificateType;
  certificate_type_display: string;
  layout_mode: CertificateLayoutMode;
  layout_mode_display: string;
  background_image: string | null;
  background_image_url: string | null;
  background_image_name: string | null;
  base_pdf: string | null;
  base_pdf_name: string | null;
  default_verse: string;
  is_active: boolean;
  fields_layout?: Record<CertificateFieldKey, CertificateFieldLayout> | null;
  created_at: string;
}

export interface EcclesiasticalCertificate {
  id: number;
  church: number;
  template: number | null;
  template_name: string | null;
  certificate_type: CertificateType;
  certificate_type_display: string;
  recipient_name: string;
  member: number | null;
  member_name: string | null;
  event_date: string;
  officiant_name: string;
  father_name: string;
  mother_name: string;
  scripture_verse: string;
  registry_book: string;
  registry_page: string;
  registry_number: string;
  generated_pdf: string | null;
  generated_pdf_name: string | null;
  created_by: number | null;
  created_at: string;
}

export interface CertificateIssueData {
  certificate_type: CertificateType;
  recipient_name: string;
  member: number | null;
  event_date: string;
  officiant_name: string;
  father_name?: string;
  mother_name?: string;
  scripture_verse?: string;
  registry_book?: string;
  registry_page?: string;
  registry_number?: string;
}

export type SundaySchoolCategory =
  | 'CHILDREN'
  | 'TEENS'
  | 'YOUTH'
  | 'ADULTS'
  | 'COUPLES'
  | 'DISCIPLESHIP';

export interface SundaySchoolClass {
  id: number;
  church: number;
  name: string;
  category: SundaySchoolCategory;
  category_display: string;
  teacher_name: string;
  co_teacher_name: string;
  room_location: string;
  is_active: boolean;
  enrollment_count: number;
  month_presence_percent: number;
  month_sessions_count: number;
  created_at: string;
  updated_at: string;
}

export interface SundaySchoolSummary {
  active_classes: number;
  enrolled_total: number;
  present_today: number;
}

export interface SundaySchoolClassPayload {
  name: string;
  category: SundaySchoolCategory;
  teacher_name: string;
  co_teacher_name?: string;
  room_location?: string;
  is_active?: boolean;
}

export interface SundaySchoolEnrollment {
  id: number;
  sunday_school_class: number;
  class_name?: string;
  member: number | null;
  member_name: string;
  student_name: string;
  phone: string;
  whatsapp_url: string | null;
  is_active: boolean;
  joined_at: string;
  presence_percent?: number;
  last_presence_date?: string | null;
}

export interface SundaySchoolEnrollmentPayload {
  student_name: string;
  phone?: string;
  member?: number | null;
  is_active?: boolean;
}

export interface SundaySchoolAttendance {
  id: number;
  session: number;
  enrollment: number;
  student_name: string;
  is_present: boolean;
  brought_bible: boolean;
  brought_magazine: boolean;
  whatsapp_url: string | null;
}

export interface SundaySchoolSession {
  id: number;
  sunday_school_class: number;
  class_name: string;
  date: string;
  topic: string;
  bibles_count: number;
  magazines_count: number;
  visitors_count: number;
  offering_amount: string;
  notes: string;
  registered_by: number | null;
  registered_by_name: string;
  present_count: number;
  attendances: SundaySchoolAttendance[];
  created_at: string;
  updated_at: string;
}

export interface SundaySchoolAttendanceInput {
  enrollment_id: number;
  is_present?: boolean;
  brought_bible?: boolean;
  brought_magazine?: boolean;
}

export interface SundaySchoolSessionPayload {
  sunday_school_class: number;
  date: string;
  topic?: string;
  bibles_count?: number;
  magazines_count?: number;
  visitors_count?: number;
  offering_amount?: string | number;
  notes?: string;
  attendance?: SundaySchoolAttendanceInput[];
}

export interface SundaySchoolReportColumn {
  date: string;
  session_id: number | null;
  topic: string;
}

export interface SundaySchoolReportStudent {
  enrollment_id: number;
  student_name: string;
  phone: string;
  whatsapp_url: string | null;
  attendance: (boolean | null)[];
  present_count: number;
  total_sessions: number;
  presence_percent: number;
  consecutive_absences: number;
  risk_evasion: boolean;
}

export interface SundaySchoolClassReport {
  class_id: number;
  class_name: string;
  category_display: string;
  teacher_name: string;
  room_location: string;
  columns: SundaySchoolReportColumn[];
  students: SundaySchoolReportStudent[];
  offering_total: string;
  avg_bibles: number;
  avg_magazines: number;
  visitors_total: number;
  session_count: number;
}

export interface SundaySchoolMonthlyReport {
  year: number;
  month: number;
  month_name: string;
  classes: SundaySchoolClassReport[];
}

export interface SundaySchoolWhatsAppRow {
  enrollment_id: number;
  student_name: string;
  phone: string;
  url: string;
}

// ---------------------------------------------------------------------------
// Louvor & Música
// ---------------------------------------------------------------------------

export interface Ministry {
  id: number;
  church: number;
  name: string;
  color: string;
  leader: number | null;
  leader_name: string;
  is_active: boolean;
  roles: MinistryRole[];
}

export interface Band {
  id: number;
  church: number;
  name: string;
  color: string;
  photo: string | null;
  leader: number | null;
  leader_name: string;
  is_active: boolean;
  song_count: number;
}

export interface MinistryRole {
  id: number;
  ministry: number;
  name: string;
  is_active: boolean;
}

export type RosterAssignmentStatus = 'PENDING' | 'CONFIRMED' | 'DECLINED';

export interface RosterAssignment {
  id: number;
  roster: number;
  ministry: number;
  ministry_name: string;
  ministry_color: string;
  role: number;
  role_name: string;
  user: number;
  user_name: string;
  status: RosterAssignmentStatus;
  status_display: string;
  notes: string;
}

export interface VolunteerRoster {
  id: number;
  church: number;
  date: string;
  time: string | null;
  theme: string;
  notes: string;
  is_published: boolean;
  created_by: number;
  created_by_name: string;
  created_at: string;
  updated_at: string;
  assignments: RosterAssignment[];
  setlist: WorshipSetlist | null;
}

export interface RosterBoardRow {
  user_name: string;
  role_name: string;
  status: RosterAssignmentStatus;
  ministry_color: string;
}

export interface WorshipSetlist {
  id: number;
  roster: number;
  items: SetlistItem[];
  created_at: string;
  updated_at: string;
}

export interface SetlistItem {
  id: number;
  setlist: number;
  song: number;
  song_title: string;
  song_artist: string;
  order: number;
  custom_key: string;
  notes: string;
}

export interface ChordItem {
  note: string;
  note_fmt: string;
  image: string;
  start: number;
  end: number;
  tempo: number | null;
  instrument: string;
}

export type ChordStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'COMPLETED'
  | 'FAILED'
  | 'MANUAL';

/** Execuções de uma música agrupadas pela banda do SETLIST (não pela banda
 *  fixa da música). Setlists sem banda vêm com `band: null`. Sempre vazio
 *  quando a música é privada. */
export interface SongBandStat {
  band: number | null;
  band_name: string;
  band_color: string;
  times_played: number;
  last_played: string | null;
}

export interface Song {
  id: number;
  church: number;
  band: number | null;
  band_name: string;
  band_color: string;
  title: string;
  artist: string;
  youtube_id: string;
  youtube_title: string;
  thumbnail_url: string;
  duration_seconds: number | null;
  original_key: string;
  church_key: string;
  bpm: number | null;
  time_signature: string;
  chords: string;
  chords_json: ChordItem[];
  lyrics: string;
  tags: string;
  band_stats: SongBandStat[];
  is_active: boolean;
  /** Privada = visível apenas para quem cadastrou. */
  is_private: boolean;
  chord_status: ChordStatus;
  chord_error: string;
  chord_retries: number;
  chord_processed_at: string | null;
  created_by: number | null;
  created_by_name: string;
  can_edit: boolean;
  /** Destaque pessoal do usuário autenticado. */
  is_highlighted: boolean;
  created_at: string;
}

export type SongPayload = {
  title: string;
  artist?: string;
  band?: number | null;
  youtube_id?: string;
  youtube_title?: string;
  thumbnail_url?: string;
  duration_seconds?: number;
  original_key?: string;
  church_key?: string;
  bpm?: number;
  time_signature?: string;
  chords?: string;
  chords_json?: Song['chords_json'];
  lyrics?: string;
  tags?: string;
  is_private?: boolean;
};

export interface PaginatedSongs {
  count: number;
  next: string | null;
  previous: string | null;
  results: Song[];
}

export interface SongHistoryItem {
  date: string;
  name: string;
  key: string;
  kind: string;
  setlist_id?: number;
  band?: number | null;
  band_name?: string;
  band_color?: string;
}

export interface YouTubeSearchResult {
  title: string;
  youtube_id: string;
  duration: string;
  channel_name: string;
  view_count: string;
  thumbnail_url: string;
}

export interface YouTubeSearchResponse {
  status: 'success' | 'unavailable';
  source?: 'requests' | 'ytdlp' | 'selenium';
  results: YouTubeSearchResult[];
  message?: string;
}

export interface ChordifyData {
  status?: 'success' | 'unavailable';
  youtube_id: string;
  chords_formatada: ChordItem[];
  format_key: string;
  derivedKey?: string;
  derivedBpm?: number;
  message?: string;
  error?: string;
}

/** Dados de pré-cadastro devolvidos por `POST /songs/check-youtube-bulk/`
 *  (subset de `Song`, espelha `SongPrefillSerializer` no backend). */
export interface SongPrefill {
  id: number;
  youtube_id: string;
  title: string;
  artist: string;
  thumbnail_url: string;
  original_key: string;
  church_key: string;
  bpm: number | null;
  time_signature: string;
  chords_json: ChordItem[];
  lyrics: string;
  tags: string;
  /** O vídeo já está no repertório da igreja ativa (o bulk-create vai
   *  ignorá-lo); quando `false`, é pré-cadastro de outra igreja. */
  same_church: boolean;
}

/** Uma linha do resultado de `POST /songs/bulk-create/`. O `index` é a
 *  posição da linha no array enviado — é ele que permite casar o erro
 *  devolvido com a linha da tabela de selecionados. */
export interface SongBulkRowResult {
  index: number;
  status: 'created' | 'skipped' | 'failed';
  id?: number;
  youtube_id?: string;
  title?: string;
  reason?: 'already_registered';
  errors?: Record<string, string[] | string>;
}

export interface SongBulkResult {
  created: number;
  skipped: number;
  failed: number;
  results: SongBulkRowResult[];
  songs: Song[];
}

export interface BandSetlistItemPayload {
  song: number;
  order?: number;
  custom_key?: string;
  notes?: string;
}

export interface BandSetlistPayload {
  band?: number | null;
  date: string;
  description: string;
  theme?: string;
  notes?: string;
  /** Quando true, só o criador enxerga o setlist. */
  is_private?: boolean;
  items?: BandSetlistItemPayload[];
}

export interface BandSetlistItem {
  id: number;
  setlist: number;
  song: number;
  song_title: string;
  song_artist: string;
  song_church_key: string;
  song_bpm: number | null;
  song_thumbnail_url: string;
  song_youtube_id: string;
  order: number;
  custom_key: string;
  notes: string;
}

export interface BandSetlist {
  id: number;
  church: number;
  band: number | null;
  band_name: string;
  band_color: string;
  date: string;
  description: string;
  theme: string;
  notes: string;
  created_by: number;
  created_by_name: string;
  is_private: boolean;
  created_at: string;
  updated_at: string;
  items: BandSetlistItem[];
  /** Ownership por item: backend computa `can_edit_setlist` (created_by==eu
   *  ou PASTOR/ADMIN); usado para liberar editar/excluir no frontend. */
  can_edit?: boolean;
  can_delete?: boolean;
  can_manage?: boolean;
}

// ---------------------------------------------------------------------------
// Carteirinha digital segura (feature 003)
// ---------------------------------------------------------------------------

export type CardLinkType = 'ADULT' | 'MINOR_DIRECT' | 'GUARDIAN' | 'RELATIVE' | 'LEGACY';
export type CardLinkState =
  | 'ACTIVE'
  | 'CONFIRMED'
  | 'CONSUMED'
  | 'EXPIRED'
  | 'BLOCKED'
  | 'REVOKED';
export type CardLinkScopeLabel = 'TITULAR' | 'CONJUGE' | 'DEPENDENTE';

export interface CardLinkScopePreview {
  member_id: number;
  name: string;
  label: CardLinkScopeLabel;
  is_minor?: boolean;
  photo?: string | null;
}

export interface CardLinkPhoneOption {
  phone: string;
  label: string;
  member_id: number;
  photo?: string | null;
}

export interface CardLinkPendency {
  code: string;
  message: string;
}

export interface CardLinkActive {
  id: number;
  link_type: CardLinkType;
  state: CardLinkState;
  card_owner_name?: string;
  recipient_name?: string;
  recipient_kinship?: string | null;
  recipient_phone: string;
  include_family?: boolean;
  created_at: string;
  sent_at: string | null;
  expires_at: string;
}

export interface StaffCardLinkMember {
  id: number;
  name: string;
  is_minor: boolean;
  birth_date: string | null;
  phone: string;
  photo?: string | null;
}

export interface StaffRelativeCardLinkOptions {
  relative_id: number;
  name: string;
  kinship: string;
  is_minor: boolean;
  phone: string;
  normalized_phone: string;
  photo: string;
  linked_member_id: number | null;
  available: boolean;
}

export interface StaffAdultCardLinkOptions {
  available: boolean;
  phones: CardLinkPhoneOption[];
  relative_options?: StaffRelativeCardLinkOptions[];
  scope_preview: CardLinkScopePreview[];
  family_scope_preview: CardLinkScopePreview[];
  family_available: boolean;
  family_shared_dob: boolean;
  max_attempts: number;
  family_max_attempts: number;
}

export interface StaffMinorDirectOptions {
  available: boolean;
  phone: string;
  scope_preview: CardLinkScopePreview[];
  max_attempts: number;
}

export interface StaffGuardianCardLinkOptions {
  relative_ids: number[];
  names: string[];
  kinships: string[];
  phone: string;
  photo?: string | null;
  scope_preview: CardLinkScopePreview[];
  max_attempts: number;
  available: boolean;
}

export interface StaffCardLinkOptions {
  member: StaffCardLinkMember;
  adult_options: StaffAdultCardLinkOptions | null;
  minor_options: {
    minor_direct: StaffMinorDirectOptions;
    guardians: StaffGuardianCardLinkOptions[];
    has_recipient?: boolean;
  } | null;
  active_links: CardLinkActive[];
  pendencies: CardLinkPendency[];
}

export interface StaffCardLinkCreatePayload {
  link_type: CardLinkType;
  recipient_phone?: string;
  guardian_relative_id?: number;
  relative_id?: number;
  include_family?: boolean;
  acknowledge_missing_guardian?: boolean;
}

export interface StaffCardLinkCreated {
  id: number;
  link_type: CardLinkType;
  state: CardLinkState;
  url: string;
  whatsapp_url: string;
  message_text: string;
  recipient_phone: string;
  recipient_label: string;
  scope_preview: CardLinkScopePreview[];
  max_attempts: number;
  expires_at: string;
}

export interface StaffCardLinkSent {
  id: number;
  sent_at: string | null;
}

export interface StaffCardLinkRevoked {
  id: number;
  state: CardLinkState;
  revoked_at: string | null;
}

export interface PublicCardLinkExchange {
  state: 'CONFIRMATION_REQUIRED';
  expires_at: string;
}

export interface PublicCardChurch {
  name: string;
  city: string;
  state: string;
  cnpj: string;
  phone: string;
  street: string;
  number: string;
  neighborhood: string;
  card_primary_color: string;
  card_secondary_color: string;
  card_valid_until: string | null;
  card_front_phrase: string;
  card_back_phrase: string;
  card_theme: CardTheme;
}

export interface PublicCardMember {
  name: string;
  photo: string | null;
  photo_position_x?: number;
  photo_position_y?: number;
  birth_date: string | null;
  baptism_date: string | null;
  cpf: string;
  marital_status: string;
  marital_status_display: string;
  card_number: string;
  phone: string;
  street: string;
  number: string;
  neighborhood: string;
  city: string;
  state: string;
  qr_hash: string;
}

export interface PublicCardEntry {
  label: CardLinkScopeLabel;
  member: PublicCardMember;
}

export interface PublicCardPayload {
  session: { expires_at: string };
  church: PublicCardChurch;
  cards: PublicCardEntry[];
}

export type MediaKind = 'IMAGE' | 'FILE';

export interface MediaAsset {
  id: string;
  name: string;
  url: string;
  kind: MediaKind;
  mime_type: string;
  size: number | null;
  source: string;
  source_label: string;
  created_at: string | null;
  can_delete: boolean;
  is_library: boolean;
  created_by_name: string;
}

export interface MediaListResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: MediaAsset[];
  sources: Record<string, string>;
}

// ---------------------------------------------------------------------------
// CFO - Curso de Forma��o de Obreiros
// ---------------------------------------------------------------------------

export type CFORole = 'DIRETOR_CFO' | 'LIDER_CFO' | 'PROFESSOR_CFO' | 'ALUNO_CFO';

export interface CFOCapabilities {
  access: boolean;
  staff: boolean;
  manage: boolean;
  student: boolean;
}

export type CFOTurmaStatus =
  | 'PLANEJADA'
  | 'ABERTA'
  | 'EM_ANDAMENTO'
  | 'CONCLUIDA'
  | 'CANCELADA';

export type CFOEnrollmentStatus =
  | 'PENDENTE'
  | 'DEFERIDO'
  | 'INDEFERIDO'
  | 'TRANCADO'
  | 'CONCLUIDO'
  | 'CANCELADO';

export type CFOAttendanceStatus =
  | 'PRESENTE'
  | 'FALTA'
  | 'FALTA_JUSTIFICADA'
  | 'ATRASO';

export type CFONoticeAudience = 'GERAL' | 'POLO' | 'TURMA' | 'EQUIPE';
export type CFONoticePriority = 'NORMAL' | 'IMPORTANTE' | 'URGENTE';

export interface CFOPolo {
  id: number;
  church: number;
  name: string;
  cep: string;
  street: string;
  number: string;
  neighborhood: string;
  city: string;
  state: string;
  phone: string;
  notes: string;
  is_active: boolean;
  turma_count?: number;
  created_at: string;
  updated_at: string;
}

export type CFOCursoLevel =
  | 'BASICO'
  | 'EDUCACAO_CRISTA'
  | 'MINISTERIO_CRISTAO'
  | 'GRADUACAO_LIVRE'
  | 'OUTRO';

export interface CFOCurso {
  id: number;
  church: number;
  name: string;
  level: CFOCursoLevel;
  level_display?: string;
  description: string;
  duration_months: number | null;
  workload_hours: number | null;
  is_active: boolean;
  turma_count?: number;
  created_at: string;
  updated_at: string;
}

export interface CFOTurma {
  id: number;
  church: number;
  polo: number;
  polo_name?: string;
  curso: number;
  curso_name?: string;
  name: string;
  start_date: string | null;
  end_date: string | null;
  weekdays: number[];
  start_time: string | null;
  end_time: string | null;
  min_attendance_percent: number;
  status: CFOTurmaStatus;
  status_display?: string;
  notes: string;
  schedule_label?: string;
  enrollment_count?: number;
  lesson_count?: number;
  created_at: string;
  updated_at: string;
}

export interface CFOMembership {
  id: number;
  church: number;
  user: number | null;
  user_name?: string;
  member: number | null;
  member_name?: string;
  role: CFORole;
  role_display?: string;
  scope_polos: number[];
  scope_turmas: number[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CFOEquipeUserOption {
  id: number;
  name: string;
  email: string;
  member_id: number | null;
  member_name: string;
}

export interface CFOEquipeMemberOption {
  id: number;
  name: string;
  user_id: number | null;
}

export interface CFOEquipeOptions {
  users: CFOEquipeUserOption[];
  members: CFOEquipeMemberOption[];
}

export type CFOCalculationMethod = 'MEDIA_SIMPLES' | 'MEDIA_PONDERADA';

export interface CFODisciplina {
  id: number;
  church: number;
  curso: number;
  curso_name?: string;
  name: string;
  description: string;
  workload_hours: number | null;
  is_active: boolean;
  offering_count?: number;
  created_at: string;
  updated_at: string;
}

export interface CFOTurmaDisciplina {
  id: number;
  church: number;
  turma: number;
  turma_name?: string;
  polo_name?: string;
  curso_name?: string;
  disciplina: number;
  disciplina_name?: string;
  disciplina_workload_hours?: number | null;
  professor: number | null;
  professor_name?: string;
  calculation_method: CFOCalculationMethod;
  calculation_method_display?: string;
  passing_grade: number | string;
  is_active: boolean;
  assessment_count?: number;
  created_at: string;
  updated_at: string;
}

export type CFOAssessmentType =
  | 'PROVA'
  | 'TRABALHO'
  | 'SEMINARIO'
  | 'PARTICIPACAO'
  | 'OUTRO';

export interface CFOAvaliacao {
  id: number;
  church: number;
  turma_disciplina: number;
  turma?: number;
  turma_name?: string;
  curso_name?: string;
  disciplina?: number;
  disciplina_name?: string;
  professor_name?: string;
  title: string;
  type: CFOAssessmentType;
  type_display?: string;
  date: string | null;
  weight: number | string;
  is_published: boolean;
  published_at: string | null;
  grade_count?: number;
  created_at: string;
  updated_at: string;
}

export interface CFOGradeRecord {
  enrollment: number;
  enrollment_name: string;
  value: string | null;
  has_grade: boolean;
  updated_at: string | null;
}

export interface CFOAssessmentGrades {
  assessment: CFOAvaliacao;
  records: CFOGradeRecord[];
}

export type CFODisciplineStatus =
  | 'SEM_NOTA'
  | 'EM_ANDAMENTO'
  | 'APROVADO'
  | 'REPROVADO';

export interface CFOStudentBulletinAssessment {
  id: number;
  title: string;
  type: CFOAssessmentType;
  type_display: string;
  date: string | null;
  weight: number | string;
  value: number | string | null;
  is_published: boolean;
  has_grade: boolean;
}

export interface CFOStudentBulletinDiscipline {
  offering_id: number;
  disciplina_id: number;
  disciplina_name: string;
  professor_name: string;
  workload_hours: number | null;
  calculation_method: CFOCalculationMethod;
  calculation_method_display: string;
  passing_grade: number | string;
  average: number | string | null;
  status: CFODisciplineStatus;
  status_display: string;
  has_pending_assessments: boolean;
  assessments_count: number;
  graded_count: number;
  assessments: CFOStudentBulletinAssessment[];
}

export interface CFOStudentBulletin {
  enrollment: CFOEnrollment;
  summary: {
    cra: number | string | null;
    total_disciplines: number;
    disciplines_with_grades: number;
    pending_disciplines: number;
  };
  disciplines: CFOStudentBulletinDiscipline[];
}

export interface CFOPublicTurma {
  id: number;
  name: string;
  polo_name?: string;
  curso_name?: string;
  schedule_label?: string;
  start_date: string | null;
  end_date: string | null;
}

export interface CFOPublicEnrollmentMeta {
  church_name: string;
  church_city: string;
  church_state: string;
  church_phone: string;
  turmas: CFOPublicTurma[];
}

export interface CFOPublicEnrollmentResult {
  id: number;
  status: CFOEnrollmentStatus;
}

export interface CFOEnrollmentLinkInfo {
  token: string;
  url: string;
}

export interface CFOEnrollment {
  id: number;
  church: number;
  turma: number;
  turma_name?: string;
  polo_name?: string;
  curso_name?: string;
  member: number | null;
  member_name?: string;
  status: CFOEnrollmentStatus;
  status_display?: string;
  full_name: string;
  photo?: string | null;
  cpf: string;
  rg: string;
  birth_date: string | null;
  marital_status: string;
  education_level: string;
  profession: string;
  phone: string;
  email: string;
  student_church: string;
  student_church_display?: string;
  father_name: string;
  mother_name: string;
  born_in_city: string;
  born_in_state: string;
  cep: string;
  street: string;
  number: string;
  neighborhood: string;
  city: string;
  state: string;
  conversion_date: string | null;
  baptism_date: string | null;
  holy_spirit_baptism: boolean;
  previous_cfo: boolean;
  previous_cfo_course: string;
  church_roles: string;
  ministry: string;
  testimony: string;
  documents: Record<string, boolean>;
  notes: string;
  status_reason: string;
  enrolled_at: string;
  approved_at: string | null;
  approved_by: number | null;
  total_lessons: number;
  present_count: number;
  attendance_percent: number;
  is_eligible_for_certificate: boolean;
  created_at: string;
  updated_at: string;
}

export interface CFOStudentReportLesson {
  id: number;
  date: string;
  title: string;
  topic: string;
  start_time: string | null;
  end_time: string | null;
  status: CFOAttendanceStatus | null;
  status_display: string;
  justification: string;
}

export interface CFOStudentReportSummary {
  total_lessons: number;
  presence_count: number;
  late_count: number;
  justified_count: number;
  absence_count: number;
  unrecorded_count: number;
  attended_count: number;
  attendance_percent: number;
  min_attendance_percent: number;
  is_below_minimum: boolean;
  consecutive_absences: number;
  is_eligible_for_certificate: boolean;
}

export interface CFOStudentReport {
  enrollment: CFOEnrollment;
  report: {
    summary: CFOStudentReportSummary;
    lessons: CFOStudentReportLesson[];
  };
  certificates: CFOCertificate[];
  generated_at: string;
}

export interface CFOLesson {
  id: number;
  church: number;
  turma: number;
  turma_name?: string;
  title: string;
  topic: string;
  description: string;
  date: string;
  start_time: string | null;
  end_time: string | null;
  teacher: number | null;
  teacher_name?: string;
  is_cancelled: boolean;
  attendance_count?: number;
  created_at: string;
  updated_at: string;
}

export interface CFOAttendanceRecord {
  enrollment: number;
  enrollment_name?: string;
  phone?: string;
  status: CFOAttendanceStatus;
  status_display?: string;
  justification?: string;
}

export interface CFOLessonAttendance {
  lesson: CFOLesson;
  records: CFOAttendanceRecord[];
}

export interface CFOLessonRoster {
  records: CFOAttendanceRecord[];
}

export interface CFOMaterial {
  id: number;
  church: number;
  curso: number | null;
  curso_name?: string;
  turma: number | null;
  turma_name?: string;
  lesson: number | null;
  lesson_title?: string;
  title: string;
  description: string;
  file_url: string | null;
  file_size: number;
  mime_type: string;
  is_published: boolean;
  created_by: number | null;
  created_by_name?: string;
  created_at: string;
  updated_at: string;
}

export interface CFONotice {
  id: number;
  church: number;
  author: number | null;
  author_name?: string;
  title: string;
  body: string;
  audience: CFONoticeAudience;
  audience_display?: string;
  priority: CFONoticePriority;
  priority_display?: string;
  polo: number | null;
  polo_name?: string;
  turma: number | null;
  turma_name?: string;
  is_pinned: boolean;
  published_at: string;
  expires_at: string | null;
  is_expired: boolean;
  reads_count?: number;
  is_read: boolean;
  created_at: string;
  updated_at: string;
}

export interface CFONoticeRead {
  id: number;
  notice: number;
  user: number;
  user_name?: string;
  read_at: string;
}

export interface CFOCertificateTemplate {
  id: number;
  church: number;
  name: string;
  orientation: 'LANDSCAPE' | 'PORTRAIT';
  orientation_display?: string;
  background_image?: string | null;
  background_url?: string | null;
  fields_layout: Record<string, unknown>;
  default_verse: string;
  is_active: boolean;
  created_at: string;
}

export interface CFOCertificate {
  id: number;
  church: number;
  template: number | null;
  template_name?: string;
  enrollment: number;
  enrollment_name?: string;
  member: number | null;
  student_name: string;
  cpf: string;
  course_name: string;
  polo_name: string;
  workload_hours: number | null;
  period: string;
  completion_date: string;
  attendance_percent: number;
  verse: string;
  director_name: string;
  validation_code: string;
  validation_url?: string;
  status: 'EMITIDO' | 'CANCELADO';
  status_display?: string;
  issued_by: number | null;
  issued_at: string;
}

export interface CFODashboardStats {
  turmas: number;
  turmas_abertas: number;
  polos: number;
  alunos: number;
  matriculas_pendentes: number;
  aulas: number;
  proximas_aulas: number;
  materiais: number;
  avisos: number;
  certificados: number;
}

export interface CFODashboard {
  stats: CFODashboardStats;
  upcoming_lessons: Array<{
    id: number;
    title: string;
    date: string;
    start_time: string | null;
    turma: string;
    polo: string;
    curso: string;
  }>;
  alerts: Array<{
    enrollment_id: number;
    student_name: string;
    turma_id: number;
    turma_name: string;
    polo_name: string;
    attendance_percent: number;
    consecutive_absences: number;
    reasons: string[];
    status: CFOEnrollmentStatus;
  }>;
  roles: CFORole[];
}
