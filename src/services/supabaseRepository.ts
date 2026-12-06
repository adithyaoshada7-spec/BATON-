import { supabase } from '../lib/supabase';
import {
  AgencySettings,
  ApprovalStatus,
  BatonDatabaseState,
  BillingModel,
  CampaignReport,
  Client,
  ClientFile,
  ContentFormat,
  ContentPiece,
  ContentPlan,
  CurrencyCode,
  HandoffLog,
  Invoice,
  InvoiceLineItem,
  InvoiceStatus,
  LockedPostingPack,
  PaymentRecord,
  PieceStage,
  PieceVersion,
  PlanItem,
  PlanStage,
  Receipt,
  ReminderLog,
  ReviewLink,
  StageSlaHours,
  StoredFileRef,
  UserProfile,
  hasNonCanonicalRoles,
  normalizeRoleId,
  normalizeRoles,
} from '../types/baton';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value?: string | null): boolean {
  return Boolean(value && UUID_REGEX.test(value));
}

export function toNullableUuid(value?: string | null): string | null {
  return isUuid(value) ? value! : null;
}

export function createDefaultAgencySettings(): AgencySettings {
  return {
    id: crypto.randomUUID(),
    agencyName: 'Faith & Hope',
    tagline: 'IMAGINATION + CREATIVITY = INNOVATION',
    address: 'Colombo, Sri Lanka',
    email: 'accounts@faithandhope.lk',
    phone: '+94 11 234 5678',
    taxRegNo: 'VAT-FH-2026-0091',
    bankName: 'Commercial Bank of Ceylon PLC',
    bankAccountName: 'Faith & Hope (Pvt) Ltd',
    bankAccountNumber: '1000482910',
    bankBranch: 'Colombo 03',
    defaultCurrency: 'LKR',
    defaultVatPercent: 18,
    defaultSsclPercent: 2.5,
    slaWarningThresholdPercent: 70,
    workingHoursOnly: true,
    workdayStartHour: 9,
    workdayEndHour: 18,
    workingDays: [1, 2, 3, 4, 5, 6],
    stageSlaHours: {
      produce: 48,
      creative_review: 16,
      am_review: 12,
      client_approval: 36,
      posting: 12,
    },
    onboardingVideoUrl: '',
    reminderWebhookUrl: '/.netlify/functions/send-reminder',
    emailAlertsEnabled: false,
    updatedAt: new Date().toISOString(),
  };
}

export function createEmptyProductionState(): BatonDatabaseState {
  return {
    agencySettings: createDefaultAgencySettings(),
    profiles: [],
    clients: [],
    clientFiles: [],
    plans: [],
    pieces: [],
    logs: [],
    invoices: [],
    payments: [],
    receipts: [],
    reports: [],
    reminders: [],
    reviewLinks: [],
    referenceNowIso: new Date().toISOString(),
  };
}

// ---------------- DB ROW INTERFACES ----------------
interface AgencySettingsRow {
  id: string;
  agency_name: string;
  tagline: string;
  address: string;
  email: string;
  phone: string;
  tax_reg_no: string;
  bank_name: string;
  bank_account_name: string;
  bank_account_number: string;
  bank_branch: string;
  default_currency: CurrencyCode;
  default_vat_percent: number;
  default_sscl_percent: number;
  sla_warning_threshold_percent: number;
  working_hours_only: boolean;
  workday_start_hour: number;
  workday_end_hour: number;
  working_days: number[];
  stage_sla_hours: StageSlaHours;
  onboarding_video_url: string;
  reminder_webhook_url: string;
  email_alerts_enabled: boolean;
  updated_at: string;
}

interface ProfileRow {
  id: string;
  email: string;
  full_name: string;
  job_title: string;
  roles: string[] | null;
  approval_status: ApprovalStatus;
  assigned_client_ids: string[];
  avatar_initials: string;
  created_at: string;
}

interface ClientRow {
  id: string;
  name: string;
  industry: string;
  primary_contact_name: string;
  primary_contact_email: string;
  primary_contact_phone: string;
  account_manager_id: string | null;
  brand_summary: string;
  tone_of_voice: string;
  target_audience: string;
  brand_colors: string[];
  platforms: string[];
  billing_model: BillingModel;
  currency: CurrencyCode;
  monthly_retainer: number;
  apply_vat: boolean;
  apply_sscl: boolean;
  itemized_rates: Record<ContentFormat, number>;
  payment_terms_days: number;
  active: boolean;
  created_at: string;
}

interface ClientFileRow {
  id: string;
  client_id: string;
  category: ClientFile['category'];
  file_name: string;
  mime_type: string;
  file_size: number;
  storage_path: string;
  uploaded_by: string | null;
  created_at: string;
}

interface ContentPlanRow {
  id: string;
  client_id: string;
  title: string;
  month_key: string;
  stage: PlanStage;
  brief_notes: string;
  strategy_summary: string;
  promotion_notes: string;
  owner_id: string | null;
  greenlit_at: string | null;
  greenlit_by_name: string | null;
  created_at: string;
  updated_at: string;
}

interface PlanItemRow {
  id: string;
  plan_id: string;
  title: string;
  platform: string;
  format: ContentFormat;
  scheduled_post_date: string;
  caption: string;
  hashtags: string;
  creative_brief: string;
  boost_planned: boolean;
  boost_budget: number;
  assigned_creative_id: string | null;
  sort_order: number;
}

interface ContentPieceRow {
  id: string;
  client_id: string;
  plan_id: string | null;
  plan_item_id: string | null;
  title: string;
  platform: string;
  format: ContentFormat;
  stage: PieceStage;
  holder_role: string;
  assignee_id: string | null;
  scheduled_post_date: string;
  stage_entered_at: string;
  creative_brief: string;
  caption: string;
  hashtags: string;
  boost_planned: boolean;
  boost_budget: number;
  revision_count: number;
  locked_posting_pack: LockedPostingPack | null;
  live_post_link: string | null;
  posted_at: string | null;
  posted_on_schedule: boolean | null;
  boost_spend: number | null;
  boost_reach: number | null;
  boost_impressions: number | null;
  boost_engagements: number | null;
  boost_clicks: number | null;
  boost_conversions: number | null;
  created_at: string;
}

interface PieceVersionRow {
  id: string;
  piece_id: string;
  version_number: number;
  notes: string;
  uploaded_by_id: string | null;
  uploaded_by_name: string;
  files: StoredFileRef[];
  created_at: string;
}

interface HandoffLogRow {
  id: string;
  client_id: string | null;
  plan_id: string | null;
  piece_id: string | null;
  action: string;
  from_stage: string | null;
  to_stage: string | null;
  from_role: string | null;
  to_role: string | null;
  actor_id: string | null;
  actor_name: string;
  actor_role: string;
  note: string;
  duration_hours: number | null;
  created_at: string;
}

interface InvoiceRow {
  id: string;
  invoice_number: string;
  client_id: string;
  plan_id: string | null;
  currency: CurrencyCode;
  issue_date: string;
  due_date: string;
  subtotal: number;
  sscl_amount: number;
  vat_amount: number;
  total_amount: number;
  amount_paid: number;
  status: InvoiceStatus;
  line_items: InvoiceLineItem[];
  notes: string;
  issued_trigger: string;
  created_at: string;
}

interface PaymentRow {
  id: string;
  invoice_id: string;
  client_id: string;
  amount: number;
  payment_method: PaymentRecord['paymentMethod'];
  reference: string;
  paid_at: string;
  recorded_by_name: string;
  created_at: string;
}

interface ReceiptRow {
  id: string;
  receipt_number: string;
  payment_id: string;
  invoice_id: string;
  client_id: string;
  currency: CurrencyCode;
  amount: number;
  balance_after: number;
  payment_method?: string;
  reference?: string;
  issued_at: string;
  issued_by_name: string;
}

interface CampaignReportMetricsSnapshot {
  plannedCount?: number;
  postedCount?: number;
  onScheduleCount?: number;
  onSchedulePercent?: number;
  totalBoostBudget?: number;
  totalBoostSpend?: number;
  totalReach?: number;
  totalImpressions?: number;
  totalEngagements?: number;
  totalClicks?: number;
  totalConversions?: number;
}

interface CampaignReportRow {
  id: string;
  client_id: string;
  month_key: string;
  title: string;
  executive_summary: string;
  metrics_snapshot: CampaignReportMetricsSnapshot | null;
  published_to_client: boolean;
  published_at: string | null;
  created_by_name: string;
  created_at: string;
}

interface ReminderRow {
  id: string;
  recipient_email: string;
  recipient_name: string;
  recipient_role: string;
  subject: string;
  summary: string;
  channel: 'in_app' | 'email';
  delivery_status: string;
  sent_by_name: string;
  created_at: string;
}

interface ReviewLinkRow {
  id: string;
  token: string;
  client_id: string;
  plan_id: string | null;
  pin_code: string | null;
  active: boolean;
  created_by_name: string;
  created_at: string;
}

// ---------------- ROW MAPPERS ----------------
function mapProfileRow(row: ProfileRow): UserProfile {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    jobTitle: row.job_title,
    roles: normalizeRoles(row.roles),
    approvalStatus: row.approval_status,
    assignedClientIds: row.assigned_client_ids || [],
    avatarInitials: row.avatar_initials || 'FH',
    createdAt: row.created_at,
  };
}

function mapAgencySettingsRow(row: AgencySettingsRow): AgencySettings {
  return {
    id: row.id,
    agencyName: row.agency_name,
    tagline: row.tagline,
    address: row.address,
    email: row.email,
    phone: row.phone,
    taxRegNo: row.tax_reg_no,
    bankName: row.bank_name,
    bankAccountName: row.bank_account_name,
    bankAccountNumber: row.bank_account_number,
    bankBranch: row.bank_branch,
    defaultCurrency: row.default_currency,
    defaultVatPercent: Number(row.default_vat_percent),
    defaultSsclPercent: Number(row.default_sscl_percent),
    slaWarningThresholdPercent: Number(row.sla_warning_threshold_percent),
    workingHoursOnly: row.working_hours_only,
    workdayStartHour: Number(row.workday_start_hour),
    workdayEndHour: Number(row.workday_end_hour),
    workingDays: row.working_days || [1, 2, 3, 4, 5, 6],
    stageSlaHours: row.stage_sla_hours,
    onboardingVideoUrl: row.onboarding_video_url || '',
    reminderWebhookUrl: row.reminder_webhook_url || '/.netlify/functions/send-reminder',
    emailAlertsEnabled: Boolean(row.email_alerts_enabled),
    updatedAt: row.updated_at,
  };
}

function mapClientRow(row: ClientRow): Client {
  return {
    id: row.id,
    name: row.name,
    industry: row.industry,
    primaryContactName: row.primary_contact_name,
    primaryContactEmail: row.primary_contact_email,
    primaryContactPhone: row.primary_contact_phone,
    accountManagerId: row.account_manager_id || '',
    brandSummary: row.brand_summary,
    toneOfVoice: row.tone_of_voice,
    targetAudience: row.target_audience,
    brandColors: row.brand_colors || [],
    platforms: row.platforms || [],
    billingModel: row.billing_model,
    currency: row.currency,
    monthlyRetainer: Number(row.monthly_retainer || 0),
    applyVat: row.apply_vat,
    applySscl: row.apply_sscl,
    itemizedRates: row.itemized_rates,
    paymentTermsDays: Number(row.payment_terms_days || 14),
    active: row.active,
    createdAt: row.created_at,
  };
}

// ---------------- AUTH PROFILE FETCH ----------------
export async function fetchProfileById(userId: string): Promise<UserProfile | null> {
  const result = await fetchProfileWithRawMeta(userId);
  return result ? result.profile : null;
}

export async function fetchProfileWithRawMeta(
  userId: string
): Promise<{ profile: UserProfile; needsRoleHeal: boolean } | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error || !data) return null;
  const row = data as ProfileRow;
  return {
    profile: mapProfileRow(row),
    needsRoleHeal: hasNonCanonicalRoles(row.roles),
  };
}

// ---------------- FULL HYDRATION ----------------
export async function fetchFullSupabaseState(): Promise<BatonDatabaseState> {
  if (!supabase) {
    return createEmptyProductionState();
  }

  const [
    settingsRes,
    profilesRes,
    clientsRes,
    clientFilesRes,
    plansRes,
    planItemsRes,
    piecesRes,
    versionsRes,
    logsRes,
    invoicesRes,
    paymentsRes,
    receiptsRes,
    reportsRes,
    remindersRes,
    reviewLinksRes,
  ] = await Promise.all([
    supabase.from('agency_settings').select('*').order('updated_at', { ascending: false }).limit(1),
    supabase.from('profiles').select('*').order('created_at', { ascending: true }),
    supabase.from('clients').select('*').order('created_at', { ascending: false }),
    supabase.from('client_files').select('*').order('created_at', { ascending: false }),
    supabase.from('content_plans').select('*').order('created_at', { ascending: false }),
    supabase.from('plan_items').select('*').order('sort_order', { ascending: true }),
    supabase.from('content_pieces').select('*').order('created_at', { ascending: false }),
    supabase.from('piece_versions').select('*').order('version_number', { ascending: true }),
    supabase.from('handoff_logs').select('*').order('created_at', { ascending: false }).limit(500),
    supabase.from('invoices').select('*').order('created_at', { ascending: false }),
    supabase.from('payments').select('*').order('created_at', { ascending: false }),
    supabase.from('receipts').select('*').order('issued_at', { ascending: false }),
    supabase.from('campaign_reports').select('*').order('created_at', { ascending: false }),
    supabase.from('reminders_log').select('*').order('created_at', { ascending: false }).limit(200),
    supabase.from('review_links').select('*').order('created_at', { ascending: false }),
  ]);

  const settingsRows = (settingsRes.data || []) as AgencySettingsRow[];
  const profiles = ((profilesRes.data || []) as ProfileRow[]).map(mapProfileRow);
  const profileNameMap = new Map(profiles.map((p) => [p.id, p.fullName]));

  const planItemsByPlan = new Map<string, PlanItem[]>();
  for (const row of (planItemsRes.data || []) as PlanItemRow[]) {
    const mapped: PlanItem = {
      id: row.id,
      planId: row.plan_id,
      title: row.title,
      platform: row.platform,
      format: row.format,
      scheduledPostDate: row.scheduled_post_date,
      caption: row.caption,
      hashtags: row.hashtags,
      creativeBrief: row.creative_brief,
      boostPlanned: row.boost_planned,
      boostBudget: Number(row.boost_budget || 0),
      assignedCreativeId: row.assigned_creative_id || undefined,
    };
    const existing = planItemsByPlan.get(row.plan_id) || [];
    existing.push(mapped);
    planItemsByPlan.set(row.plan_id, existing);
  }

  const plans: ContentPlan[] = ((plansRes.data || []) as ContentPlanRow[]).map((row) => ({
    id: row.id,
    clientId: row.client_id,
    title: row.title,
    monthKey: row.month_key,
    stage: row.stage,
    briefNotes: row.brief_notes,
    strategySummary: row.strategy_summary,
    promotionNotes: row.promotion_notes,
    ownerId: row.owner_id || '',
    items: planItemsByPlan.get(row.id) || [],
    greenlitAt: row.greenlit_at || undefined,
    greenlitByName: row.greenlit_by_name || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  const versionsByPiece = new Map<string, PieceVersion[]>();
  for (const row of (versionsRes.data || []) as PieceVersionRow[]) {
    const mapped: PieceVersion = {
      id: row.id,
      pieceId: row.piece_id,
      versionNumber: Number(row.version_number),
      notes: row.notes,
      uploadedById: row.uploaded_by_id || '',
      uploadedByName: row.uploaded_by_name,
      files: row.files || [],
      createdAt: row.created_at,
    };
    const existing = versionsByPiece.get(row.piece_id) || [];
    existing.push(mapped);
    versionsByPiece.set(row.piece_id, existing);
  }

  const pieces: ContentPiece[] = ((piecesRes.data || []) as ContentPieceRow[]).map((row) => ({
    id: row.id,
    clientId: row.client_id,
    planId: row.plan_id || undefined,
    planItemId: row.plan_item_id || undefined,
    title: row.title,
    platform: row.platform,
    format: row.format,
    stage: row.stage,
    holderRole: normalizeRoleId(row.holder_role) || 'graphic_designer',
    assigneeId: row.assignee_id || '',
    scheduledPostDate: row.scheduled_post_date,
    stageEnteredAt: row.stage_entered_at,
    creativeBrief: row.creative_brief,
    caption: row.caption,
    hashtags: row.hashtags,
    boostPlanned: row.boost_planned,
    boostBudget: Number(row.boost_budget || 0),
    revisionCount: Number(row.revision_count || 0),
    versions: versionsByPiece.get(row.id) || [],
    lockedPostingPack: row.locked_posting_pack || undefined,
    livePostLink: row.live_post_link || undefined,
    postedAt: row.posted_at || undefined,
    postedOnSchedule: row.posted_on_schedule ?? undefined,
    boostSpend: row.boost_spend ?? undefined,
    boostReach: row.boost_reach ?? undefined,
    boostImpressions: row.boost_impressions ?? undefined,
    boostEngagements: row.boost_engagements ?? undefined,
    boostClicks: row.boost_clicks ?? undefined,
    boostConversions: row.boost_conversions ?? undefined,
    createdAt: row.created_at,
  }));

  const clientFiles: ClientFile[] = ((clientFilesRes.data || []) as ClientFileRow[]).map(
    (row) => ({
      id: row.id,
      clientId: row.client_id,
      category: row.category,
      fileName: row.file_name,
      mimeType: row.mime_type,
      fileSize: Number(row.file_size || 0),
      storageType: 'supabase',
      storageKey: row.storage_path,
      uploadedAt: row.created_at,
      uploadedByName: row.uploaded_by
        ? profileNameMap.get(row.uploaded_by) || 'Faith & Hope Staff'
        : 'Faith & Hope Staff',
    })
  );

  const logs: HandoffLog[] = ((logsRes.data || []) as HandoffLogRow[]).map((row) => ({
    id: row.id,
    clientId: row.client_id || undefined,
    planId: row.plan_id || undefined,
    pieceId: row.piece_id || undefined,
    action: row.action,
    fromStage: row.from_stage || undefined,
    toStage: row.to_stage || undefined,
    fromRole: normalizeRoleId(row.from_role) || undefined,
    toRole: normalizeRoleId(row.to_role) || undefined,
    actorId: row.actor_id || 'external-client',
    actorName: row.actor_name,
    actorRole: normalizeRoleId(row.actor_role) || 'planner_writer',
    note: row.note,
    durationHours: row.duration_hours ?? undefined,
    createdAt: row.created_at,
  }));

  const invoices: Invoice[] = ((invoicesRes.data || []) as InvoiceRow[]).map((row) => ({
    id: row.id,
    invoiceNumber: row.invoice_number,
    clientId: row.client_id,
    planId: row.plan_id || undefined,
    currency: row.currency,
    issueDate: row.issue_date,
    dueDate: row.due_date,
    subtotal: Number(row.subtotal || 0),
    ssclAmount: Number(row.sscl_amount || 0),
    vatAmount: Number(row.vat_amount || 0),
    totalAmount: Number(row.total_amount || 0),
    amountPaid: Number(row.amount_paid || 0),
    status: row.status,
    lineItems: row.line_items || [],
    notes: row.notes,
    issuedTrigger: row.issued_trigger,
    createdAt: row.created_at,
  }));

  const payments: PaymentRecord[] = ((paymentsRes.data || []) as PaymentRow[]).map((row) => ({
    id: row.id,
    invoiceId: row.invoice_id,
    clientId: row.client_id,
    amount: Number(row.amount || 0),
    paymentMethod: row.payment_method,
    reference: row.reference,
    paidAt: row.paid_at,
    recordedByName: row.recorded_by_name,
    createdAt: row.created_at,
  }));

  const receipts: Receipt[] = ((receiptsRes.data || []) as ReceiptRow[]).map((row) => ({
    id: row.id,
    receiptNumber: row.receipt_number,
    paymentId: row.payment_id,
    invoiceId: row.invoice_id,
    clientId: row.client_id,
    currency: row.currency,
    amount: Number(row.amount || 0),
    balanceAfter: Number(row.balance_after || 0),
    paymentMethod: row.payment_method || 'Bank Transfer',
    reference: row.reference || '',
    issuedAt: row.issued_at,
    issuedByName: row.issued_by_name,
  }));

  const reports: CampaignReport[] = ((reportsRes.data || []) as CampaignReportRow[]).map((row) => {
    const snap = row.metrics_snapshot || {};
    return {
      id: row.id,
      clientId: row.client_id,
      monthKey: row.month_key,
      title: row.title,
      executiveSummary: row.executive_summary,
      plannedCount: Number(snap.plannedCount ?? 0),
      postedCount: Number(snap.postedCount ?? 0),
      onScheduleCount: Number(snap.onScheduleCount ?? 0),
      onSchedulePercent: Number(snap.onSchedulePercent ?? 100),
      totalBoostBudget: Number(snap.totalBoostBudget ?? 0),
      totalBoostSpend: Number(snap.totalBoostSpend ?? 0),
      totalReach: Number(snap.totalReach ?? 0),
      totalImpressions: Number(snap.totalImpressions ?? 0),
      totalEngagements: Number(snap.totalEngagements ?? 0),
      totalClicks: Number(snap.totalClicks ?? 0),
      totalConversions: Number(snap.totalConversions ?? 0),
      publishedToClient: row.published_to_client,
      publishedAt: row.published_at || undefined,
      createdByName: row.created_by_name,
      createdAt: row.created_at,
    };
  });

  const reminders: ReminderLog[] = ((remindersRes.data || []) as ReminderRow[]).map((row) => ({
    id: row.id,
    recipientEmail: row.recipient_email,
    recipientName: row.recipient_name,
    recipientRole: normalizeRoleId(row.recipient_role) || 'planner_writer',
    subject: row.subject,
    summary: row.summary,
    channel: row.channel,
    deliveryStatus: row.delivery_status,
    sentByName: row.sent_by_name,
    createdAt: row.created_at,
  }));

  const reviewLinks: ReviewLink[] = ((reviewLinksRes.data || []) as ReviewLinkRow[]).map(
    (row) => ({
      id: row.id,
      token: row.token,
      clientId: row.client_id,
      planId: row.plan_id || undefined,
      pinCode: row.pin_code || undefined,
      active: row.active,
      createdByName: row.created_by_name,
      createdAt: row.created_at,
    })
  );

  return {
    agencySettings: settingsRows[0]
      ? mapAgencySettingsRow(settingsRows[0])
      : createDefaultAgencySettings(),
    profiles,
    clients: ((clientsRes.data || []) as ClientRow[]).map(mapClientRow),
    clientFiles,
    plans,
    pieces,
    logs,
    invoices,
    payments,
    receipts,
    reports,
    reminders,
    reviewLinks,
    referenceNowIso: new Date().toISOString(),
  };
}

// ---------------- WRITE-THROUGH MUTATIONS ----------------
interface SupabaseErrorLike {
  message: string;
  code?: string;
  details?: string | null;
  hint?: string | null;
}

export function formatSupabaseError(error: SupabaseErrorLike): string {
  const codePrefix = error.code ? `[${error.code}] ` : '';
  const detailsSuffix =
    error.details && error.details.trim() && error.details.trim() !== error.message.trim()
      ? ` — ${error.details.trim()}`
      : '';
  const hintSuffix =
    error.hint && error.hint.trim() ? ` (${error.hint.trim()})` : '';
  return `${codePrefix}${error.message}${detailsSuffix}${hintSuffix}`;
}

function logWriteError(label: string, error: SupabaseErrorLike | null): void {
  if (error) {
    console.error(`[BATON Supabase] ${label}:`, formatSupabaseError(error));
  }
}

export async function upsertAgencySettingsRow(settings: AgencySettings): Promise<string | null> {
  if (!supabase) return null;
  const payload = {
    ...(isUuid(settings.id) ? { id: settings.id } : {}),
    agency_name: settings.agencyName,
    tagline: settings.tagline,
    address: settings.address,
    email: settings.email,
    phone: settings.phone,
    tax_reg_no: settings.taxRegNo,
    bank_name: settings.bankName,
    bank_account_name: settings.bankAccountName,
    bank_account_number: settings.bankAccountNumber,
    bank_branch: settings.bankBranch,
    default_currency: settings.defaultCurrency,
    default_vat_percent: settings.defaultVatPercent,
    default_sscl_percent: settings.defaultSsclPercent,
    sla_warning_threshold_percent: settings.slaWarningThresholdPercent,
    working_hours_only: settings.workingHoursOnly,
    workday_start_hour: settings.workdayStartHour,
    workday_end_hour: settings.workdayEndHour,
    working_days: settings.workingDays,
    stage_sla_hours: settings.stageSlaHours,
    onboarding_video_url: settings.onboardingVideoUrl,
    reminder_webhook_url: settings.reminderWebhookUrl,
    email_alerts_enabled: settings.emailAlertsEnabled,
    updated_at: settings.updatedAt,
  };
  const { error } = await supabase.from('agency_settings').upsert(payload);
  logWriteError('upsertAgencySettingsRow', error);
  return error ? formatSupabaseError(error) : null;
}

export async function updateProfileRow(
  userId: string,
  patch: Partial<UserProfile>
): Promise<string | null> {
  if (!supabase || !isUuid(userId)) return null;
  const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.roles !== undefined) payload.roles = patch.roles;
  if (patch.approvalStatus !== undefined) payload.approval_status = patch.approvalStatus;
  if (patch.assignedClientIds !== undefined) {
    payload.assigned_client_ids = patch.assignedClientIds.filter((id) => isUuid(id));
  }
  if (patch.fullName !== undefined) payload.full_name = patch.fullName;
  if (patch.jobTitle !== undefined) payload.job_title = patch.jobTitle;

  const { error } = await supabase.from('profiles').update(payload).eq('id', userId);
  logWriteError('updateProfileRow', error);
  return error ? formatSupabaseError(error) : null;
}

function toClientRowPayload(client: Client) {
  return {
    id: client.id,
    name: client.name,
    industry: client.industry,
    primary_contact_name: client.primaryContactName,
    primary_contact_email: client.primaryContactEmail,
    primary_contact_phone: client.primaryContactPhone,
    account_manager_id: toNullableUuid(client.accountManagerId),
    brand_summary: client.brandSummary,
    tone_of_voice: client.toneOfVoice,
    target_audience: client.targetAudience,
    brand_colors: client.brandColors,
    platforms: client.platforms,
    billing_model: client.billingModel,
    currency: client.currency,
    monthly_retainer: client.monthlyRetainer,
    apply_vat: client.applyVat,
    apply_sscl: client.applySscl,
    itemized_rates: client.itemizedRates,
    payment_terms_days: client.paymentTermsDays,
    active: client.active,
    created_at: client.createdAt,
  };
}

export async function insertClientRow(client: Client): Promise<string | null> {
  if (!supabase) return null;
  const { error } = await supabase.from('clients').insert(toClientRowPayload(client));
  logWriteError('insertClientRow', error);
  return error ? formatSupabaseError(error) : null;
}

export async function upsertClientRow(client: Client): Promise<string | null> {
  if (!supabase) return null;
  const { error } = await supabase.from('clients').upsert(toClientRowPayload(client));
  logWriteError('upsertClientRow', error);
  return error ? formatSupabaseError(error) : null;
}

export async function insertClientFileRow(
  file: ClientFile,
  uploadedById?: string
): Promise<string | null> {
  if (!supabase) return null;
  const { error } = await supabase.from('client_files').insert({
    id: file.id,
    client_id: file.clientId,
    category: file.category,
    file_name: file.fileName,
    mime_type: file.mimeType,
    file_size: file.fileSize,
    storage_path: file.storageKey,
    uploaded_by: toNullableUuid(uploadedById),
    created_at: file.uploadedAt,
  });
  logWriteError('insertClientFileRow', error);
  return error ? formatSupabaseError(error) : null;
}

export async function upsertPlanRow(plan: ContentPlan): Promise<string | null> {
  if (!supabase) return null;
  const { error } = await supabase.from('content_plans').upsert({
    id: plan.id,
    client_id: plan.clientId,
    title: plan.title,
    month_key: plan.monthKey,
    stage: plan.stage,
    brief_notes: plan.briefNotes,
    strategy_summary: plan.strategySummary,
    promotion_notes: plan.promotionNotes,
    owner_id: toNullableUuid(plan.ownerId),
    greenlit_at: plan.greenlitAt || null,
    greenlit_by_name: plan.greenlitByName || null,
    created_at: plan.createdAt,
    updated_at: plan.updatedAt,
  });
  logWriteError('upsertPlanRow', error);
  return error ? formatSupabaseError(error) : null;
}

export async function insertPlanItemRow(
  item: PlanItem,
  sortOrder = 0
): Promise<string | null> {
  if (!supabase) return null;
  const { error } = await supabase.from('plan_items').insert({
    id: item.id,
    plan_id: item.planId,
    title: item.title,
    platform: item.platform,
    format: item.format,
    scheduled_post_date: item.scheduledPostDate,
    caption: item.caption,
    hashtags: item.hashtags,
    creative_brief: item.creativeBrief,
    boost_planned: item.boostPlanned,
    boost_budget: item.boostBudget,
    assigned_creative_id: toNullableUuid(item.assignedCreativeId),
    sort_order: sortOrder,
  });
  logWriteError('insertPlanItemRow', error);
  return error ? formatSupabaseError(error) : null;
}

export async function updatePlanItemRow(
  itemId: string,
  patch: Partial<PlanItem>
): Promise<string | null> {
  if (!supabase || !isUuid(itemId)) return null;
  const payload: Record<string, unknown> = {};
  if (patch.title !== undefined) payload.title = patch.title;
  if (patch.platform !== undefined) payload.platform = patch.platform;
  if (patch.format !== undefined) payload.format = patch.format;
  if (patch.scheduledPostDate !== undefined) payload.scheduled_post_date = patch.scheduledPostDate;
  if (patch.caption !== undefined) payload.caption = patch.caption;
  if (patch.hashtags !== undefined) payload.hashtags = patch.hashtags;
  if (patch.creativeBrief !== undefined) payload.creative_brief = patch.creativeBrief;
  if (patch.boostPlanned !== undefined) payload.boost_planned = patch.boostPlanned;
  if (patch.boostBudget !== undefined) payload.boost_budget = patch.boostBudget;
  if (patch.assignedCreativeId !== undefined) {
    payload.assigned_creative_id = toNullableUuid(patch.assignedCreativeId);
  }
  const { error } = await supabase.from('plan_items').update(payload).eq('id', itemId);
  logWriteError('updatePlanItemRow', error);
  return error ? formatSupabaseError(error) : null;
}

export async function deletePlanItemRow(itemId: string): Promise<string | null> {
  if (!supabase || !isUuid(itemId)) return null;
  const { error } = await supabase.from('plan_items').delete().eq('id', itemId);
  logWriteError('deletePlanItemRow', error);
  return error ? formatSupabaseError(error) : null;
}

function toPieceRowPayload(piece: ContentPiece) {
  return {
    id: piece.id,
    client_id: piece.clientId,
    plan_id: toNullableUuid(piece.planId),
    plan_item_id: toNullableUuid(piece.planItemId),
    title: piece.title,
    platform: piece.platform,
    format: piece.format,
    stage: piece.stage,
    holder_role: piece.holderRole,
    assignee_id: toNullableUuid(piece.assigneeId),
    scheduled_post_date: piece.scheduledPostDate,
    stage_entered_at: piece.stageEnteredAt,
    creative_brief: piece.creativeBrief,
    caption: piece.caption,
    hashtags: piece.hashtags,
    boost_planned: piece.boostPlanned,
    boost_budget: piece.boostBudget,
    revision_count: piece.revisionCount,
    locked_posting_pack: piece.lockedPostingPack ?? null,
    live_post_link: piece.livePostLink ?? null,
    posted_at: piece.postedAt ?? null,
    posted_on_schedule: piece.postedOnSchedule ?? null,
    boost_spend: piece.boostSpend ?? 0,
    boost_reach: piece.boostReach ?? 0,
    boost_impressions: piece.boostImpressions ?? 0,
    boost_engagements: piece.boostEngagements ?? 0,
    boost_clicks: piece.boostClicks ?? 0,
    boost_conversions: piece.boostConversions ?? 0,
    created_at: piece.createdAt,
  };
}

export async function upsertPieceRow(piece: ContentPiece): Promise<string | null> {
  if (!supabase) return null;
  const { error } = await supabase.from('content_pieces').upsert(toPieceRowPayload(piece));
  logWriteError('upsertPieceRow', error);
  return error ? formatSupabaseError(error) : null;
}

export async function insertPieceVersionRow(version: PieceVersion): Promise<string | null> {
  if (!supabase) return null;
  const { error } = await supabase.from('piece_versions').insert({
    id: version.id,
    piece_id: version.pieceId,
    version_number: version.versionNumber,
    notes: version.notes,
    uploaded_by_id: toNullableUuid(version.uploadedById),
    uploaded_by_name: version.uploadedByName,
    files: version.files,
    created_at: version.createdAt,
  });
  logWriteError('insertPieceVersionRow', error);
  return error ? formatSupabaseError(error) : null;
}

export async function insertHandoffLogRow(log: HandoffLog): Promise<string | null> {
  if (!supabase) return null;
  const { error } = await supabase.from('handoff_logs').insert({
    id: isUuid(log.id) ? log.id : crypto.randomUUID(),
    client_id: toNullableUuid(log.clientId),
    plan_id: toNullableUuid(log.planId),
    piece_id: toNullableUuid(log.pieceId),
    action: log.action,
    from_stage: log.fromStage ?? null,
    to_stage: log.toStage ?? null,
    from_role: log.fromRole ?? null,
    to_role: log.toRole ?? null,
    actor_id: toNullableUuid(log.actorId),
    actor_name: log.actorName,
    actor_role: log.actorRole,
    note: log.note,
    duration_hours: log.durationHours ?? null,
    created_at: log.createdAt,
  });
  logWriteError('insertHandoffLogRow', error);
  return error ? formatSupabaseError(error) : null;
}

export async function persistGreenlightResult(params: {
  plan: ContentPlan;
  spawnedPieces: ContentPiece[];
  invoice: Invoice;
  log: HandoffLog;
}): Promise<string | null> {
  if (!supabase) return null;

  const planErr = await upsertPlanRow(params.plan);
  if (planErr) return planErr;

  if (params.spawnedPieces.length > 0) {
    const { error: piecesErr } = await supabase
      .from('content_pieces')
      .insert(params.spawnedPieces.map(toPieceRowPayload));
    logWriteError('persistGreenlightResult.pieces', piecesErr);
    if (piecesErr) return formatSupabaseError(piecesErr);
  }

  const { error: invErr } = await supabase.from('invoices').insert({
    id: params.invoice.id,
    invoice_number: params.invoice.invoiceNumber,
    client_id: params.invoice.clientId,
    plan_id: toNullableUuid(params.invoice.planId),
    currency: params.invoice.currency,
    issue_date: params.invoice.issueDate,
    due_date: params.invoice.dueDate,
    subtotal: params.invoice.subtotal,
    sscl_amount: params.invoice.ssclAmount,
    vat_amount: params.invoice.vatAmount,
    total_amount: params.invoice.totalAmount,
    amount_paid: params.invoice.amountPaid,
    status: params.invoice.status,
    line_items: params.invoice.lineItems,
    notes: params.invoice.notes,
    issued_trigger: params.invoice.issuedTrigger,
    created_at: params.invoice.createdAt,
  });
  logWriteError('persistGreenlightResult.invoice', invErr);
  if (invErr) return formatSupabaseError(invErr);

  return insertHandoffLogRow(params.log);
}

export async function persistInvoicePayment(params: {
  invoiceId: string;
  amountPaid: number;
  status: InvoiceStatus;
  payment: PaymentRecord;
  receipt: Receipt;
  log: HandoffLog;
}): Promise<string | null> {
  if (!supabase) return null;

  const { error: invErr } = await supabase
    .from('invoices')
    .update({ amount_paid: params.amountPaid, status: params.status })
    .eq('id', params.invoiceId);
  logWriteError('persistInvoicePayment.invoice', invErr);
  if (invErr) return formatSupabaseError(invErr);

  const { error: payErr } = await supabase.from('payments').insert({
    id: params.payment.id,
    invoice_id: params.payment.invoiceId,
    client_id: params.payment.clientId,
    amount: params.payment.amount,
    payment_method: params.payment.paymentMethod,
    reference: params.payment.reference,
    paid_at: params.payment.paidAt,
    recorded_by_name: params.payment.recordedByName,
    created_at: params.payment.createdAt,
  });
  logWriteError('persistInvoicePayment.payment', payErr);
  if (payErr) return formatSupabaseError(payErr);

  const { error: rcpErr } = await supabase.from('receipts').insert({
    id: params.receipt.id,
    receipt_number: params.receipt.receiptNumber,
    payment_id: params.receipt.paymentId,
    invoice_id: params.receipt.invoiceId,
    client_id: params.receipt.clientId,
    currency: params.receipt.currency,
    amount: params.receipt.amount,
    balance_after: params.receipt.balanceAfter,
    payment_method: params.receipt.paymentMethod,
    reference: params.receipt.reference,
    issued_at: params.receipt.issuedAt,
    issued_by_name: params.receipt.issuedByName,
  });
  logWriteError('persistInvoicePayment.receipt', rcpErr);
  if (rcpErr) return formatSupabaseError(rcpErr);

  return insertHandoffLogRow(params.log);
}

export async function upsertCampaignReportRow(report: CampaignReport): Promise<string | null> {
  if (!supabase) return null;
  const { error } = await supabase.from('campaign_reports').upsert({
    id: report.id,
    client_id: report.clientId,
    month_key: report.monthKey,
    title: report.title,
    executive_summary: report.executiveSummary,
    metrics_snapshot: {
      plannedCount: report.plannedCount,
      postedCount: report.postedCount,
      onScheduleCount: report.onScheduleCount,
      onSchedulePercent: report.onSchedulePercent,
      totalBoostBudget: report.totalBoostBudget,
      totalBoostSpend: report.totalBoostSpend,
      totalReach: report.totalReach,
      totalImpressions: report.totalImpressions,
      totalEngagements: report.totalEngagements,
      totalClicks: report.totalClicks,
      totalConversions: report.totalConversions,
    },
    published_to_client: report.publishedToClient,
    published_at: report.publishedAt ?? null,
    created_by_name: report.createdByName,
    created_at: report.createdAt,
  });
  logWriteError('upsertCampaignReportRow', error);
  return error ? formatSupabaseError(error) : null;
}

export async function insertReminderLogRow(reminder: ReminderLog): Promise<string | null> {
  if (!supabase) return null;
  const { error } = await supabase.from('reminders_log').insert({
    id: reminder.id,
    recipient_email: reminder.recipientEmail,
    recipient_name: reminder.recipientName,
    recipient_role: reminder.recipientRole,
    subject: reminder.subject,
    summary: reminder.summary,
    channel: reminder.channel,
    delivery_status: reminder.deliveryStatus,
    sent_by_name: reminder.sentByName,
    created_at: reminder.createdAt,
  });
  logWriteError('insertReminderLogRow', error);
  return error ? formatSupabaseError(error) : null;
}

export async function upsertReviewLinkRow(link: ReviewLink): Promise<string | null> {
  if (!supabase) return null;
  const { error } = await supabase.from('review_links').upsert({
    id: link.id,
    token: link.token,
    client_id: link.clientId,
    plan_id: toNullableUuid(link.planId),
    pin_code: link.pinCode ?? null,
    active: link.active,
    created_by_name: link.createdByName,
    created_at: link.createdAt,
  });
  logWriteError('upsertReviewLinkRow', error);
  return error ? formatSupabaseError(error) : null;
}

export async function updateReviewLinkRow(
  linkId: string,
  patch: Partial<Pick<ReviewLink, 'pinCode' | 'active'>>
): Promise<string | null> {
  if (!supabase || !isUuid(linkId)) return null;
  const payload: Record<string, unknown> = {};
  if (patch.pinCode !== undefined) payload.pin_code = patch.pinCode ?? null;
  if (patch.active !== undefined) payload.active = patch.active;
  const { error } = await supabase.from('review_links').update(payload).eq('id', linkId);
  logWriteError('updateReviewLinkRow', error);
  return error ? formatSupabaseError(error) : null;
}

// ---------------- SEQUENTIAL PARENT -> CHILD -> AUDIT LOG HELPERS ----------------
export type PersistClientStep = 'createClient' | 'assignClientToCreator' | 'createClientLog';

export async function persistNewClient(params: {
  client: Client;
  creatorProfileUpdate?: { userId: string; assignedClientIds: string[] } | null;
  log: HandoffLog;
}): Promise<{ ok: boolean; step?: PersistClientStep; error?: string }> {
  if (!supabase) return { ok: true };

  // Step 1: Commit public.clients row first so FK dependents never race ahead
  const clientErr = await insertClientRow(params.client);
  if (clientErr) {
    return { ok: false, step: 'createClient', error: clientErr };
  }

  // Step 2: Update creator profile scope (if applicable)
  let profileErr: string | null = null;
  if (params.creatorProfileUpdate) {
    profileErr = await updateProfileRow(params.creatorProfileUpdate.userId, {
      assignedClientIds: params.creatorProfileUpdate.assignedClientIds,
    });
  }

  // Step 3: Append audit trail entry strictly after public.clients exists
  const logErr = await insertHandoffLogRow(params.log);
  if (logErr) {
    return { ok: false, step: 'createClientLog', error: logErr };
  }
  if (profileErr) {
    return { ok: false, step: 'assignClientToCreator', error: profileErr };
  }

  return { ok: true };
}

export async function persistClientFileWithLog(
  file: ClientFile,
  uploadedById: string | undefined,
  log: HandoffLog
): Promise<string | null> {
  if (!supabase) return null;
  const err = await insertClientFileRow(file, uploadedById);
  if (err) return err;
  return insertHandoffLogRow(log);
}

export async function persistPlanWithLog(
  plan: ContentPlan,
  log: HandoffLog
): Promise<string | null> {
  if (!supabase) return null;
  const err = await upsertPlanRow(plan);
  if (err) return err;
  return insertHandoffLogRow(log);
}

export async function persistPieceWithLog(
  piece: ContentPiece,
  log: HandoffLog
): Promise<string | null> {
  if (!supabase) return null;
  const err = await upsertPieceRow(piece);
  if (err) return err;
  return insertHandoffLogRow(log);
}

export async function persistPieceVersionAndPieceWithLog(
  version: PieceVersion,
  piece: ContentPiece,
  log: HandoffLog
): Promise<string | null> {
  if (!supabase) return null;
  // Ensure parent piece exists/updates before inserting version and audit log
  const pieceErr = await upsertPieceRow(piece);
  if (pieceErr) return pieceErr;
  const verErr = await insertPieceVersionRow(version);
  if (verErr) return verErr;
  return insertHandoffLogRow(log);
}

export async function persistCampaignReportWithLog(
  report: CampaignReport,
  log: HandoffLog
): Promise<string | null> {
  if (!supabase) return null;
  const err = await upsertCampaignReportRow(report);
  if (err) return err;
  return insertHandoffLogRow(log);
}

export async function persistProfileUpdateWithLog(
  userId: string,
  patch: Partial<UserProfile>,
  log: HandoffLog
): Promise<string | null> {
  if (!supabase) return null;
  const err = await updateProfileRow(userId, patch);
  if (err) return err;
  return insertHandoffLogRow(log);
}

export async function persistAgencySettingsWithLog(
  settings: AgencySettings,
  log: HandoffLog
): Promise<string | null> {
  if (!supabase) return null;
  const err = await upsertAgencySettingsRow(settings);
  if (err) return err;
  return insertHandoffLogRow(log);
}

// ---------------- EXTERNAL CLIENT REVIEW PORTAL RPCs ----------------
export interface PublicReviewMeta {
  valid: boolean;
  clientName?: string;
  requiresPin?: boolean;
  planTitle?: string | null;
}

export interface PublicReviewClientSummary {
  id: string;
  name: string;
  primaryContactName: string;
}

export type PublicReviewActionType =
  | 'greenlight_plan'
  | 'request_plan_edits'
  | 'approve_piece'
  | 'request_piece_revision';

export interface PublicReviewPayloadResult {
  ok: boolean;
  error?: string;
  client?: PublicReviewClientSummary;
  plan?: ContentPlan | null;
  pieces?: ContentPiece[];
}

export async function fetchPublicReviewMeta(token: string): Promise<PublicReviewMeta> {
  if (!supabase) return { valid: false };
  const { data, error } = await supabase.rpc('public_get_review_meta', {
    p_token: token,
  });
  if (error || !data) return { valid: false };
  return data as PublicReviewMeta;
}

export async function fetchPublicReviewPayload(
  token: string,
  pin: string
): Promise<PublicReviewPayloadResult> {
  if (!supabase) return { ok: false, error: 'supabase_unconfigured' };
  const { data, error } = await supabase.rpc('public_get_review_payload', {
    p_token: token,
    p_pin: pin,
  });
  if (error || !data) {
    return { ok: false, error: error?.message || 'load_failed' };
  }
  return data as PublicReviewPayloadResult;
}

export async function submitPublicReviewAction(params: {
  token: string;
  pin: string;
  action: PublicReviewActionType;
  targetId: string;
  reviewerName: string;
  note?: string;
}): Promise<PublicReviewPayloadResult> {
  if (!supabase) return { ok: false, error: 'supabase_unconfigured' };
  const { data, error } = await supabase.rpc('public_submit_review_action', {
    p_token: params.token,
    p_pin: params.pin,
    p_action: params.action,
    p_target_id: params.targetId,
    p_reviewer_name: params.reviewerName,
    p_note: params.note ?? '',
  });
  if (error || !data) {
    return { ok: false, error: error?.message || 'action_failed' };
  }
  return data as PublicReviewPayloadResult;
}
