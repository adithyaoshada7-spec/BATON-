export type RoleId =
  | 'admin_ceo'
  | 'account_manager'
  | 'planner_writer'
  | 'head_of_creative'
  | 'graphic_designer'
  | 'animator'
  | 'video_editor'
  | 'videographer'
  | 'publisher'
  | 'finance'
  | 'client';

export type ContentFormat =
  | 'static'
  | 'carousel'
  | 'animation'
  | 'video_edit'
  | 'shoot';

export type PlanStage =
  | 'brief'
  | 'strategy'
  | 'titles_captions'
  | 'promotion_check'
  | 'client_greenlight'
  | 'greenlit';

export type PieceStage =
  | 'produce'
  | 'creative_review'
  | 'am_review'
  | 'client_approval'
  | 'posting'
  | 'posted';

export type BillingModel = 'retainer' | 'itemized' | 'hybrid';
export type CurrencyCode = 'LKR' | 'USD' | 'GBP' | 'AUD';
export type InvoiceStatus = 'issued' | 'partially_paid' | 'paid' | 'overdue' | 'void';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface RoleMeta {
  id: RoleId;
  label: string;
  shortLabel: string;
  description: string;
  isClient: boolean;
}

export const ROLES: Record<RoleId, RoleMeta> = {
  admin_ceo: {
    id: 'admin_ceo',
    label: 'Admin / CEO',
    shortLabel: 'Admin / CEO',
    description: 'Full visibility across Today, pipeline bottlenecks, team approvals, billing, and agency setup.',
    isClient: false,
  },
  account_manager: {
    id: 'account_manager',
    label: 'Account Manager',
    shortLabel: 'Account Manager',
    description: 'Owns client briefs, promotion plan check, brand check approvals, daily reminders, and month-end reports.',
    isClient: false,
  },
  planner_writer: {
    id: 'planner_writer',
    label: 'Planner / Writer',
    shortLabel: 'Planner / Writer',
    description: 'Drafts monthly strategy, titles, captions, and hashtags in Content plans.',
    isClient: false,
  },
  head_of_creative: {
    id: 'head_of_creative',
    label: 'Head of Creative',
    shortLabel: 'Head of Creative',
    description: 'First quality gate on creative deliverables before Account Manager review.',
    isClient: false,
  },
  graphic_designer: {
    id: 'graphic_designer',
    label: 'Graphic Designer',
    shortLabel: 'Graphic Designer',
    description: 'Produces static and carousel artwork against approved briefs and copy.',
    isClient: false,
  },
  animator: {
    id: 'animator',
    label: 'Animator',
    shortLabel: 'Animator',
    description: 'Produces motion graphics and animated social deliverables.',
    isClient: false,
  },
  video_editor: {
    id: 'video_editor',
    label: 'Video Editor',
    shortLabel: 'Video Editor',
    description: 'Edits Reels, TikToks, and campaign video deliverables.',
    isClient: false,
  },
  videographer: {
    id: 'videographer',
    label: 'Videographer',
    shortLabel: 'Videographer',
    description: 'Executes shoots and delivers raw/master video production.',
    isClient: false,
  },
  publisher: {
    id: 'publisher',
    label: 'Publisher',
    shortLabel: 'Publisher',
    description: 'Downloads locked Posting packs, publishes on schedule, logs live URLs & boost results.',
    isClient: false,
  },
  finance: {
    id: 'finance',
    label: 'Finance',
    shortLabel: 'Finance',
    description: 'Monitors Greenlight invoices, records full or partial payments, and issues automatic receipts.',
    isClient: false,
  },
  client: {
    id: 'client',
    label: 'Client',
    shortLabel: 'Client',
    description: 'Client portal access to Greenlight monthly plans, approve final posts, view reports, and download invoices/receipts.',
    isClient: true,
  },
};

export const ROLE_ORDER_FOR_CHART: RoleId[] = [
  'head_of_creative',
  'client',
  'video_editor',
  'publisher',
  'account_manager',
  'animator',
  'graphic_designer',
  'videographer',
  'planner_writer',
  'finance',
];

export const INTERNAL_AGENCY_ROLES: RoleId[] = [
  'admin_ceo',
  'account_manager',
  'planner_writer',
  'head_of_creative',
  'graphic_designer',
  'animator',
  'video_editor',
  'videographer',
  'publisher',
  'finance',
];

const ROLE_ALIAS_MAP: Record<string, RoleId> = (() => {
  const map: Record<string, RoleId> = {};
  const simplify = (value: string) =>
    value.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

  (Object.keys(ROLES) as RoleId[]).forEach((roleId) => {
    map[roleId] = roleId;
    map[simplify(roleId)] = roleId;
    map[simplify(ROLES[roleId].label)] = roleId;
    map[simplify(ROLES[roleId].shortLabel)] = roleId;
  });

  const extraAliases: Record<string, RoleId> = {
    admin: 'admin_ceo',
    ceo: 'admin_ceo',
    'managing director': 'admin_ceo',
    am: 'account_manager',
    planner: 'planner_writer',
    writer: 'planner_writer',
    copywriter: 'planner_writer',
    'creative head': 'head_of_creative',
    'creative director': 'head_of_creative',
    designer: 'graphic_designer',
    'motion designer': 'animator',
    editor: 'video_editor',
    camera: 'videographer',
    'social media manager': 'publisher',
    accounts: 'finance',
    accountant: 'finance',
  };

  Object.entries(extraAliases).forEach(([alias, roleId]) => {
    map[simplify(alias)] = roleId;
  });

  return map;
})();

export function normalizeRoleId(raw: string | null | undefined): RoleId | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const directKey = trimmed.toLowerCase();
  if (directKey in ROLES) {
    return directKey as RoleId;
  }
  const simplified = directKey.replace(/[^a-z0-9]+/g, ' ').trim();
  return ROLE_ALIAS_MAP[simplified] ?? null;
}

export function normalizeRoles(
  rawRoles: readonly string[] | null | undefined,
  fallback: RoleId = 'planner_writer'
): RoleId[] {
  if (!Array.isArray(rawRoles) || rawRoles.length === 0) {
    return [fallback];
  }
  const seen = new Set<RoleId>();
  const normalized: RoleId[] = [];
  for (const raw of rawRoles) {
    const roleId = normalizeRoleId(raw);
    if (roleId && !seen.has(roleId)) {
      seen.add(roleId);
      normalized.push(roleId);
    }
  }
  return normalized.length > 0 ? normalized : [fallback];
}

export function hasNonCanonicalRoles(
  rawRoles: readonly string[] | null | undefined
): boolean {
  if (!Array.isArray(rawRoles) || rawRoles.length === 0) return true;
  const seen = new Set<string>();
  for (const raw of rawRoles) {
    if (typeof raw !== 'string' || !(raw in ROLES) || seen.has(raw)) {
      return true;
    }
    seen.add(raw);
  }
  return false;
}

export function getRoleLabel(role: string | null | undefined): string {
  const roleId = normalizeRoleId(role);
  if (roleId) return ROLES[roleId].label;
  return role?.trim() || 'Team Member';
}

export const FORMAT_META: Record<
  ContentFormat,
  { label: string; produceLabel: string; role: RoleId }
> = {
  static: { label: 'Static Post', produceLabel: 'Graphic design', role: 'graphic_designer' },
  carousel: { label: 'Carousel', produceLabel: 'Carousel design', role: 'graphic_designer' },
  animation: { label: 'Animation / Motion', produceLabel: 'Animation', role: 'animator' },
  video_edit: { label: 'Video Edit / Reel', produceLabel: 'Video edit', role: 'video_editor' },
  shoot: { label: 'On-Site Shoot', produceLabel: 'Shoot & video', role: 'videographer' },
};

export const PLAN_STAGE_ORDER: { id: PlanStage; label: string; holderRole: RoleId; stepNumber: string }[] = [
  { id: 'brief', label: '1. Client Brief', holderRole: 'account_manager', stepNumber: 'Step 1' },
  { id: 'strategy', label: '2a. Strategy', holderRole: 'planner_writer', stepNumber: 'Step 2' },
  { id: 'titles_captions', label: '2b. Titles & Captions', holderRole: 'planner_writer', stepNumber: 'Step 2' },
  { id: 'promotion_check', label: '2c. Promotion Check', holderRole: 'account_manager', stepNumber: 'Step 2' },
  { id: 'client_greenlight', label: '3. Awaiting Greenlight', holderRole: 'client', stepNumber: 'Step 3' },
  { id: 'greenlit', label: 'Greenlit & Live', holderRole: 'publisher', stepNumber: 'Done' },
];

export const PIECE_STAGE_META: Record<
  PieceStage,
  { label: string; step: string; nextStage?: PieceStage; defaultRole?: RoleId }
> = {
  produce: { label: 'Produce', step: 'Step 4 · Produce', nextStage: 'creative_review' },
  creative_review: { label: 'Creative review', step: 'Step 5 · Approve', nextStage: 'am_review', defaultRole: 'head_of_creative' },
  am_review: { label: 'AM brand check', step: 'Step 5 · Approve', nextStage: 'client_approval', defaultRole: 'account_manager' },
  client_approval: { label: 'Client approval', step: 'Step 5 · Approve', nextStage: 'posting', defaultRole: 'client' },
  posting: { label: 'Posting', step: 'Step 6 · Post & boost', nextStage: 'posted', defaultRole: 'publisher' },
  posted: { label: 'Posted', step: 'Step 7 · Complete' },
};

export interface StageSlaHours {
  produce: number;
  creative_review: number;
  am_review: number;
  client_approval: number;
  posting: number;
}

export interface AgencySettings {
  id: string;
  agencyName: string;
  tagline: string;
  address: string;
  email: string;
  phone: string;
  taxRegNo: string;
  bankName: string;
  bankAccountName: string;
  bankAccountNumber: string;
  bankBranch: string;
  defaultCurrency: CurrencyCode;
  defaultVatPercent: number;
  defaultSsclPercent: number;
  slaWarningThresholdPercent: number;
  workingHoursOnly: boolean;
  workdayStartHour: number;
  workdayEndHour: number;
  workingDays: number[]; // 0 = Sun, 1 = Mon ... 6 = Sat
  stageSlaHours: StageSlaHours;
  onboardingVideoUrl: string;
  reminderWebhookUrl: string;
  emailAlertsEnabled: boolean;
  updatedAt: string;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  jobTitle: string;
  roles: RoleId[];
  approvalStatus: ApprovalStatus;
  assignedClientIds: string[];
  avatarInitials: string;
  passwordDemo?: string;
  createdAt: string;
}

export interface StoredFileRef {
  id: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  storageType: 'indexeddb' | 'supabase' | 'inline_svg';
  storageKey: string; // IndexedDB key, Supabase path, or inline SVG data URI
  uploadedAt: string;
  uploadedByName?: string;
}

export interface ClientFile extends StoredFileRef {
  clientId: string;
  category: 'brand_guide' | 'brief' | 'logo_pack' | 'other';
}

export interface Client {
  id: string;
  name: string;
  industry: string;
  primaryContactName: string;
  primaryContactEmail: string;
  primaryContactPhone: string;
  accountManagerId: string;
  brandSummary: string;
  toneOfVoice: string;
  targetAudience: string;
  brandColors: string[];
  platforms: string[];
  billingModel: BillingModel;
  currency: CurrencyCode;
  monthlyRetainer: number;
  applyVat: boolean;
  applySscl: boolean;
  itemizedRates: Record<ContentFormat, number>;
  paymentTermsDays: number;
  active: boolean;
  createdAt: string;
}

export interface PlanItem {
  id: string;
  planId: string;
  title: string;
  platform: string;
  format: ContentFormat;
  scheduledPostDate: string; // YYYY-MM-DD
  caption: string;
  hashtags: string;
  creativeBrief: string;
  boostPlanned: boolean;
  boostBudget: number;
  assignedCreativeId?: string;
}

export interface ContentPlan {
  id: string;
  clientId: string;
  title: string;
  monthKey: string; // YYYY-MM
  stage: PlanStage;
  briefNotes: string;
  strategySummary: string;
  promotionNotes: string;
  ownerId: string;
  items: PlanItem[];
  greenlitAt?: string;
  greenlitByName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PieceVersion {
  id: string;
  pieceId: string;
  versionNumber: number;
  notes: string;
  uploadedById: string;
  uploadedByName: string;
  files: StoredFileRef[];
  createdAt: string;
}

export interface LockedPostingPack {
  versionNumber: number;
  files: StoredFileRef[];
  caption: string;
  hashtags: string;
  lockedAt: string;
  approvedByName: string;
}

export interface ContentPiece {
  id: string;
  clientId: string;
  planId?: string;
  planItemId?: string;
  title: string;
  platform: string;
  format: ContentFormat;
  stage: PieceStage;
  holderRole: RoleId;
  assigneeId: string;
  scheduledPostDate: string; // YYYY-MM-DD
  stageEnteredAt: string; // ISO string
  creativeBrief: string;
  caption: string;
  hashtags: string;
  boostPlanned: boolean;
  boostBudget: number;
  revisionCount: number;
  versions: PieceVersion[];
  lockedPostingPack?: LockedPostingPack;
  livePostLink?: string;
  postedAt?: string;
  postedOnSchedule?: boolean;
  boostSpend?: number;
  boostReach?: number;
  boostImpressions?: number;
  boostEngagements?: number;
  boostClicks?: number;
  boostConversions?: number;
  createdAt: string;
}

export interface HandoffLog {
  id: string;
  clientId?: string;
  planId?: string;
  pieceId?: string;
  action: string;
  fromStage?: string;
  toStage?: string;
  fromRole?: RoleId;
  toRole?: RoleId;
  actorId: string;
  actorName: string;
  actorRole: RoleId;
  note: string;
  durationHours?: number;
  createdAt: string;
}

export interface InvoiceLineItem {
  id: string;
  description: string;
  category: 'retainer' | 'deliverable' | 'boost' | 'other';
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  clientId: string;
  planId?: string;
  currency: CurrencyCode;
  issueDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  subtotal: number;
  ssclAmount: number;
  vatAmount: number;
  totalAmount: number;
  amountPaid: number;
  status: InvoiceStatus;
  lineItems: InvoiceLineItem[];
  notes: string;
  issuedTrigger: string;
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  invoiceId: string;
  clientId: string;
  amount: number;
  paymentMethod: 'Bank Transfer' | 'Card' | 'Cheque' | 'Cash' | 'Online Gateway';
  reference: string;
  paidAt: string;
  recordedByName: string;
  createdAt: string;
}

export interface Receipt {
  id: string;
  receiptNumber: string;
  paymentId: string;
  invoiceId: string;
  clientId: string;
  currency: CurrencyCode;
  amount: number;
  balanceAfter: number;
  paymentMethod: string;
  reference: string;
  issuedAt: string;
  issuedByName: string;
}

export interface CampaignReport {
  id: string;
  clientId: string;
  monthKey: string;
  title: string;
  executiveSummary: string;
  plannedCount: number;
  postedCount: number;
  onScheduleCount: number;
  onSchedulePercent: number;
  totalBoostBudget: number;
  totalBoostSpend: number;
  totalReach: number;
  totalImpressions: number;
  totalEngagements: number;
  totalClicks: number;
  totalConversions: number;
  publishedToClient: boolean;
  publishedAt?: string;
  createdByName: string;
  createdAt: string;
}

export interface ReminderLog {
  id: string;
  recipientEmail: string;
  recipientName: string;
  recipientRole: RoleId;
  subject: string;
  summary: string;
  channel: 'in_app' | 'email';
  deliveryStatus: string;
  sentByName: string;
  createdAt: string;
}

export interface ReviewLink {
  id: string;
  token: string;
  clientId: string;
  planId?: string;
  pinCode?: string;
  active: boolean;
  createdByName: string;
  createdAt: string;
}

export interface BatonDatabaseState {
  agencySettings: AgencySettings;
  profiles: UserProfile[];
  clients: Client[];
  clientFiles: ClientFile[];
  plans: ContentPlan[];
  pieces: ContentPiece[];
  logs: HandoffLog[];
  invoices: Invoice[];
  payments: PaymentRecord[];
  receipts: Receipt[];
  reports: CampaignReport[];
  reminders: ReminderLog[];
  reviewLinks: ReviewLink[];
  referenceNowIso: string; // Supports realistic demo clock aligned with agency cycle or live wall clock
}

export type AppPage =
  | 'today'
  | 'pipeline'
  | 'plans'
  | 'clients'
  | 'invoices'
  | 'efficiency'
  | 'reports'
  | 'reminders'
  | 'team'
  | 'setup';
