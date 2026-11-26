import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { computeElapsedHours } from '../lib/sla';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  buildInvoiceFromPlan,
  loadLocalSession,
  loadLocalState,
  resetLocalState,
  saveLocalSession,
  saveLocalState,
  syncWithSupabaseIfAvailable,
} from '../services/batonStore';
import {
  AgencySettings,
  BatonDatabaseState,
  CampaignReport,
  Client,
  ClientFile,
  ContentFormat,
  ContentPiece,
  ContentPlan,
  FORMAT_META,
  HandoffLog,
  Invoice,
  PaymentRecord,
  PIECE_STAGE_META,
  PlanItem,
  PlanStage,
  Receipt,
  ReminderLog,
  ReviewLink,
  RoleId,
  ROLES,
  StoredFileRef,
  UserProfile,
} from '../types/baton';

interface AuthSessionState {
  userId: string;
  activeRole: RoleId;
  signedOutExplicitly?: boolean;
}

interface BatonContextValue {
  state: BatonDatabaseState;
  now: Date;
  currentUser: UserProfile | null;
  activeRole: RoleId;
  supabaseStatus: { configured: boolean; connected: boolean };
  toast: { id: string; message: string; type: 'success' | 'error' | 'info' } | null;
  clearToast: () => void;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;

  // Auth & Role Switcher
  signInWithEmail: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  registerTeamMember: (input: {
    fullName: string;
    email: string;
    jobTitle: string;
    password: string;
  }) => Promise<{ ok: boolean; message: string }>;
  quickDemoLogin: (userId: string, role?: RoleId) => void;
  switchActiveRole: (role: RoleId) => void;
  signOut: () => void;

  // Clients
  createClient: (input: Omit<Client, 'id' | 'createdAt' | 'active'>) => Client;
  updateClient: (clientId: string, patch: Partial<Client>) => void;
  addClientFile: (clientId: string, fileRef: StoredFileRef, category: ClientFile['category']) => void;

  // Content Plans (Steps 1-3)
  createPlan: (input: {
    clientId: string;
    title: string;
    monthKey: string;
    briefNotes: string;
    strategySummary: string;
    promotionNotes: string;
  }) => ContentPlan;
  updatePlan: (planId: string, patch: Partial<ContentPlan>) => void;
  advancePlanStage: (planId: string, targetStage: PlanStage, note?: string) => void;
  addPlanItem: (planId: string, item: Omit<PlanItem, 'id' | 'planId'>) => void;
  updatePlanItem: (planId: string, itemId: string, patch: Partial<PlanItem>) => void;
  deletePlanItem: (planId: string, itemId: string) => void;
  greenlightPlan: (
    planId: string,
    approverOverride?: { name: string; role: RoleId }
  ) => { invoice: Invoice; spawnedPieces: ContentPiece[] } | null;
  requestPlanEdits: (
    planId: string,
    note: string,
    actorOverride?: { name: string; role: RoleId }
  ) => void;
  createOrGetReviewLink: (clientId: string, planId?: string, pinCode?: string) => ReviewLink;

  // Content Pipeline (Steps 4-7)
  createAdHocPiece: (input: {
    clientId: string;
    title: string;
    platform: string;
    format: ContentFormat;
    scheduledPostDate: string;
    creativeBrief: string;
    caption: string;
    hashtags: string;
    boostPlanned: boolean;
    boostBudget: number;
    assigneeId?: string;
  }) => ContentPiece;
  updatePieceMeta: (pieceId: string, patch: Partial<ContentPiece>) => void;
  uploadPieceVersionAndSubmit: (
    pieceId: string,
    files: StoredFileRef[],
    notes: string,
    submitForReview: boolean
  ) => void;
  approvePieceStage: (
    pieceId: string,
    note?: string,
    approverOverride?: { name: string; role: RoleId }
  ) => void;
  requestPieceRevision: (
    pieceId: string,
    feedback: string,
    actorOverride?: { name: string; role: RoleId }
  ) => void;
  markPieceAsPosted: (
    pieceId: string,
    livePostLink: string,
    postedAtIso: string
  ) => { ok: boolean; error?: string };
  recordBoostMetrics: (
    pieceId: string,
    metrics: {
      boostSpend: number;
      boostReach: number;
      boostImpressions: number;
      boostEngagements: number;
      boostClicks: number;
      boostConversions: number;
    }
  ) => void;

  // Finance (Invoices & Auto-Receipts)
  recordInvoicePayment: (input: {
    invoiceId: string;
    amount: number;
    paymentMethod: PaymentRecord['paymentMethod'];
    reference: string;
    paidAt?: string;
  }) => { payment: PaymentRecord; receipt: Receipt } | null;

  // Campaign Reports
  generateOrUpdateCampaignReport: (input: {
    clientId: string;
    monthKey: string;
    executiveSummary: string;
  }) => CampaignReport;
  publishCampaignReport: (reportId: string) => void;

  // Reminders
  sendReminder: (input: {
    recipientEmail: string;
    recipientName: string;
    recipientRole: RoleId;
    subject: string;
    summary: string;
    channel: 'in_app' | 'email';
  }) => Promise<ReminderLog>;

  // Team & Agency Setup
  approveTeamUser: (userId: string, roles: RoleId[], assignedClientIds: string[]) => void;
  rejectTeamUser: (userId: string) => void;
  updateTeamUser: (userId: string, patch: Partial<UserProfile>) => void;
  inviteTeamUser: (input: {
    fullName: string;
    email: string;
    jobTitle: string;
    roles: RoleId[];
    assignedClientIds: string[];
  }) => UserProfile;
  updateAgencySettings: (patch: Partial<AgencySettings>) => void;
  resetDemoWorkspace: () => void;
}

const BatonContext = createContext<BatonContextValue | null>(null);

const SIGNED_OUT_FLAG_KEY = 'baton_fh_signed_out_v1';

export const BatonProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<BatonDatabaseState>(() => loadLocalState());
  const [now, setNow] = useState<Date>(() => new Date());
  const [supabaseStatus, setSupabaseStatus] = useState({
    configured: isSupabaseConfigured,
    connected: false,
  });
  const [toast, setToast] = useState<{
    id: string;
    message: string;
    type: 'success' | 'error' | 'info';
  } | null>(null);

  const [session, setSession] = useState<AuthSessionState | null>(() => {
    const explicitlySignedOut = localStorage.getItem(SIGNED_OUT_FLAG_KEY) === '1';
    if (explicitlySignedOut) return null;
    const saved = loadLocalSession();
    if (saved) {
      return {
        userId: saved.userId,
        activeRole: saved.activeRole as RoleId,
      };
    }
    // Default instant workspace session for Chatura (Admin / CEO) when local mode starts
    return {
      userId: 'user-chatura',
      activeRole: 'admin_ceo',
    };
  });

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    syncWithSupabaseIfAvailable().then((res) => {
      setSupabaseStatus({ configured: isSupabaseConfigured, connected: res.connected });
    });
  }, []);

  useEffect(() => {
    saveLocalState(state);
  }, [state]);

  useEffect(() => {
    if (session) {
      saveLocalSession({ userId: session.userId, activeRole: session.activeRole });
      localStorage.removeItem(SIGNED_OUT_FLAG_KEY);
    } else {
      saveLocalSession(null);
    }
  }, [session]);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = crypto.randomUUID();
    setToast({ id, message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 4500);
  };

  const clearToast = () => setToast(null);

  const currentUser = useMemo(() => {
    if (!session) return null;
    return state.profiles.find((p) => p.id === session.userId) || null;
  }, [session, state.profiles]);

  const activeRole: RoleId = useMemo(() => {
    if (!currentUser || !session) return 'admin_ceo';
    if (currentUser.roles.includes(session.activeRole)) {
      return session.activeRole;
    }
    return currentUser.roles[0] || 'planner_writer';
  }, [currentUser, session]);

  const getDefaultAssigneeForRole = (
    profiles: UserProfile[],
    role: RoleId,
    clientId?: string
  ): string => {
    if (role === 'client' && clientId) {
      const clientUser = profiles.find(
        (p) =>
          p.approvalStatus === 'approved' &&
          p.roles.includes('client') &&
          p.assignedClientIds.includes(clientId)
      );
      if (clientUser) return clientUser.id;
    }
    const staff = profiles.find(
      (p) =>
        p.approvalStatus === 'approved' &&
        p.roles.includes(role) &&
        p.id !== 'user-chatura'
    );
    if (staff) return staff.id;
    const anyMatch = profiles.find(
      (p) => p.approvalStatus === 'approved' && p.roles.includes(role)
    );
    return anyMatch?.id || 'user-chatura';
  };

  const makeActor = (override?: { name: string; role: RoleId }) => {
    if (override) {
      return {
        id: currentUser?.id || 'external-reviewer',
        name: override.name,
        role: override.role,
      };
    }
    return {
      id: currentUser?.id || 'user-chatura',
      name: currentUser?.fullName || 'Chatura Manaram Gunatilake',
      role: activeRole,
    };
  };

  const appendLog = (
    logs: HandoffLog[],
    entry: Omit<HandoffLog, 'id' | 'createdAt'>
  ): HandoffLog[] => [
    {
      ...entry,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    },
    ...logs,
  ];

  // ---------------- AUTH & ROLE ----------------
  const signInWithEmail = async (email: string, password: string) => {
    const normalized = email.trim().toLowerCase();
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalized,
        password,
      });
      if (!error && data.user) {
        const localMatch = state.profiles.find((p) => p.email.toLowerCase() === normalized);
        if (localMatch) {
          if (localMatch.approvalStatus === 'pending') {
            return {
              ok: false,
              error: 'Your account is pending Admin approval & role assignment in Team & access.',
            };
          }
          if (localMatch.approvalStatus === 'rejected') {
            return { ok: false, error: 'Your registration was declined by the agency admin.' };
          }
          setSession({ userId: localMatch.id, activeRole: localMatch.roles[0] || 'planner_writer' });
          return { ok: true };
        }
      }
    }

    const user = state.profiles.find((p) => p.email.toLowerCase() === normalized);
    if (!user) {
      return { ok: false, error: 'No account found with that work email. Register first or use Quick Demo Access.' };
    }
    if (user.passwordDemo && password !== user.passwordDemo) {
      return { ok: false, error: 'Incorrect password.' };
    }
    if (user.approvalStatus === 'pending') {
      return {
        ok: false,
        error: 'Step 2 in progress: Your account is waiting for Admin approval and role assignment.',
      };
    }
    if (user.approvalStatus === 'rejected') {
      return { ok: false, error: 'Access for this account has been deactivated.' };
    }
    setSession({
      userId: user.id,
      activeRole: user.roles[0] || 'planner_writer',
    });
    showToast(`Welcome back to BATON, ${user.fullName.split(' ')[0]}!`);
    return { ok: true };
  };

  const registerTeamMember = async (input: {
    fullName: string;
    email: string;
    jobTitle: string;
    password: string;
  }) => {
    const normalized = input.email.trim().toLowerCase();
    if (state.profiles.some((p) => p.email.toLowerCase() === normalized)) {
      return { ok: false, message: 'An account with that email already exists.' };
    }
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signUp({
        email: normalized,
        password: input.password,
        options: {
          data: { full_name: input.fullName, job_title: input.jobTitle },
        },
      });
    }

    const parts = input.fullName.trim().split(/\s+/);
    const initials = parts
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('');

    const newProfile: UserProfile = {
      id: `user-${crypto.randomUUID().slice(0, 8)}`,
      email: normalized,
      fullName: input.fullName.trim(),
      jobTitle: input.jobTitle.trim() || 'Team Member',
      roles: ['planner_writer'],
      approvalStatus: 'pending',
      assignedClientIds: [],
      avatarInitials: initials || 'FH',
      passwordDemo: input.password,
      createdAt: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      profiles: [...prev.profiles, newProfile],
      logs: appendLog(prev.logs, {
        action: 'New Team Registration Submitted',
        actorId: newProfile.id,
        actorName: newProfile.fullName,
        actorRole: 'planner_writer',
        note: `Registered with ${newProfile.email}. Pending Admin approval & role assignment.`,
      }),
    }));

    return {
      ok: true,
      message:
        'Step 1 complete! Your account is now in the Team & access approval queue. Once approved by an Admin, you can sign in.',
    };
  };

  const quickDemoLogin = (userId: string, role?: RoleId) => {
    const user = state.profiles.find((p) => p.id === userId);
    if (!user || user.approvalStatus !== 'approved') return;
    setSession({
      userId: user.id,
      activeRole: role && user.roles.includes(role) ? role : user.roles[0],
    });
    showToast(`Signed in as ${user.fullName}`);
  };

  const switchActiveRole = (role: RoleId) => {
    if (!currentUser || !currentUser.roles.includes(role)) return;
    setSession({ userId: currentUser.id, activeRole: role });
    showToast(`Now working as ${ROLES[role].label}`, 'info');
  };

  const signOut = () => {
    localStorage.setItem(SIGNED_OUT_FLAG_KEY, '1');
    setSession(null);
    if (isSupabaseConfigured && supabase) {
      supabase.auth.signOut().catch(() => {});
    }
  };

  // ---------------- CLIENTS ----------------
  const createClient: BatonContextValue['createClient'] = (input) => {
    const newClient: Client = {
      ...input,
      id: `client-${crypto.randomUUID().slice(0, 8)}`,
      active: true,
      createdAt: new Date().toISOString(),
    };
    const actor = makeActor();
    setState((prev) => ({
      ...prev,
      clients: [newClient, ...prev.clients],
      profiles: prev.profiles.map((p) =>
        p.id === 'user-chatura'
          ? { ...p, assignedClientIds: [...p.assignedClientIds, newClient.id] }
          : p
      ),
      logs: appendLog(prev.logs, {
        clientId: newClient.id,
        action: 'Client Home Created',
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        note: `Created client workspace for ${newClient.name} (${newClient.billingModel}, ${newClient.currency}).`,
      }),
    }));
    showToast(`Created client home for ${newClient.name}`);
    return newClient;
  };

  const updateClient: BatonContextValue['updateClient'] = (clientId, patch) => {
    const actor = makeActor();
    setState((prev) => ({
      ...prev,
      clients: prev.clients.map((c) => (c.id === clientId ? { ...c, ...patch } : c)),
      logs: appendLog(prev.logs, {
        clientId,
        action: 'Client Brief / Billing Updated',
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        note: 'Updated client profile, brand brief, or billing configuration.',
      }),
    }));
    showToast('Client settings saved');
  };

  const addClientFile: BatonContextValue['addClientFile'] = (clientId, fileRef, category) => {
    const actor = makeActor();
    const record: ClientFile = {
      ...fileRef,
      clientId,
      category,
    };
    setState((prev) => ({
      ...prev,
      clientFiles: [record, ...prev.clientFiles],
      logs: appendLog(prev.logs, {
        clientId,
        action: 'Brand File Uploaded',
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        note: `Uploaded ${fileRef.fileName} (${category.replace('_', ' ')}).`,
      }),
    }));
    showToast(`Uploaded ${fileRef.fileName}`);
  };

  // ---------------- CONTENT PLANS (STEPS 1-3) ----------------
  const createPlan: BatonContextValue['createPlan'] = (input) => {
    const actor = makeActor();
    const nowIso = new Date().toISOString();
    const plan: ContentPlan = {
      id: `plan-${crypto.randomUUID().slice(0, 8)}`,
      clientId: input.clientId,
      title: input.title,
      monthKey: input.monthKey,
      stage: 'brief',
      briefNotes: input.briefNotes,
      strategySummary: input.strategySummary,
      promotionNotes: input.promotionNotes,
      ownerId: actor.id,
      items: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    setState((prev) => ({
      ...prev,
      plans: [plan, ...prev.plans],
      logs: appendLog(prev.logs, {
        clientId: input.clientId,
        planId: plan.id,
        action: 'Monthly Plan Created',
        toStage: 'brief',
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        note: `Started monthly plan "${plan.title}".`,
      }),
    }));
    showToast(`Created plan "${plan.title}"`);
    return plan;
  };

  const updatePlan: BatonContextValue['updatePlan'] = (planId, patch) => {
    setState((prev) => ({
      ...prev,
      plans: prev.plans.map((pl) =>
        pl.id === planId ? { ...pl, ...patch, updatedAt: new Date().toISOString() } : pl
      ),
    }));
  };

  const advancePlanStage: BatonContextValue['advancePlanStage'] = (planId, targetStage, note) => {
    const actor = makeActor();
    setState((prev) => {
      const target = prev.plans.find((p) => p.id === planId);
      if (!target) return prev;
      return {
        ...prev,
        plans: prev.plans.map((p) =>
          p.id === planId ? { ...p, stage: targetStage, updatedAt: new Date().toISOString() } : p
        ),
        logs: appendLog(prev.logs, {
          clientId: target.clientId,
          planId: target.id,
          action: 'Plan Baton Passed',
          fromStage: target.stage,
          toStage: targetStage,
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          note: note || `Moved monthly plan from ${target.stage} to ${targetStage}.`,
        }),
      };
    });
    showToast(`Plan advanced to ${targetStage.replace('_', ' ')}`);
  };

  const addPlanItem: BatonContextValue['addPlanItem'] = (planId, item) => {
    const newItem: PlanItem = {
      ...item,
      id: `pitem-${crypto.randomUUID().slice(0, 8)}`,
      planId,
    };
    setState((prev) => ({
      ...prev,
      plans: prev.plans.map((p) =>
        p.id === planId
          ? { ...p, items: [...p.items, newItem], updatedAt: new Date().toISOString() }
          : p
      ),
    }));
    showToast(`Added "${item.title}" to plan`);
  };

  const updatePlanItem: BatonContextValue['updatePlanItem'] = (planId, itemId, patch) => {
    setState((prev) => ({
      ...prev,
      plans: prev.plans.map((p) =>
        p.id === planId
          ? {
              ...p,
              items: p.items.map((it) => (it.id === itemId ? { ...it, ...patch } : it)),
              updatedAt: new Date().toISOString(),
            }
          : p
      ),
    }));
  };

  const deletePlanItem: BatonContextValue['deletePlanItem'] = (planId, itemId) => {
    setState((prev) => ({
      ...prev,
      plans: prev.plans.map((p) =>
        p.id === planId
          ? {
              ...p,
              items: p.items.filter((it) => it.id !== itemId),
              updatedAt: new Date().toISOString(),
            }
          : p
      ),
    }));
  };

  const greenlightPlan: BatonContextValue['greenlightPlan'] = (planId, approverOverride) => {
    const plan = state.plans.find((p) => p.id === planId);
    if (!plan) return null;
    if (plan.stage === 'greenlit') return null;
    const client = state.clients.find((c) => c.id === plan.clientId);
    if (!client) return null;

    const actor = makeActor(approverOverride);
    const nowDate = new Date();
    const nowIso = nowDate.toISOString();

    const spawnedPieces: ContentPiece[] = plan.items.map((item) => {
      const formatRole = FORMAT_META[item.format].role;
      const assigneeId =
        item.assignedCreativeId ||
        getDefaultAssigneeForRole(state.profiles, formatRole, client.id);
      return {
        id: `piece-${crypto.randomUUID().slice(0, 8)}`,
        clientId: client.id,
        planId: plan.id,
        planItemId: item.id,
        title: item.title,
        platform: item.platform,
        format: item.format,
        stage: 'produce',
        holderRole: formatRole,
        assigneeId,
        scheduledPostDate: item.scheduledPostDate,
        stageEnteredAt: nowIso,
        creativeBrief: item.creativeBrief,
        caption: item.caption,
        hashtags: item.hashtags,
        boostPlanned: item.boostPlanned,
        boostBudget: item.boostBudget,
        revisionCount: 0,
        versions: [],
        createdAt: nowIso,
      };
    });

    const invoice = buildInvoiceFromPlan(
      plan,
      client,
      state.agencySettings,
      state.invoices.length,
      nowDate
    );

    setState((prev) => ({
      ...prev,
      plans: prev.plans.map((p) =>
        p.id === planId
          ? {
              ...p,
              stage: 'greenlit',
              greenlitAt: nowIso,
              greenlitByName: actor.name,
              updatedAt: nowIso,
            }
          : p
      ),
      pieces: [...spawnedPieces, ...prev.pieces],
      invoices: [invoice, ...prev.invoices],
      logs: appendLog(prev.logs, {
        clientId: client.id,
        planId: plan.id,
        action: 'Plan Greenlit — Pipeline Spawned & Invoice Issued',
        fromStage: plan.stage,
        toStage: 'greenlit',
        fromRole: actor.role,
        toRole: 'publisher',
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        note: `Greenlit "${plan.title}". Spawned ${spawnedPieces.length} production piece(s) and auto-issued ${invoice.invoiceNumber}.`,
      }),
    }));

    showToast(
      `Greenlit! Spawned ${spawnedPieces.length} pipeline pieces & issued ${invoice.invoiceNumber}.`
    );
    return { invoice, spawnedPieces };
  };

  const requestPlanEdits: BatonContextValue['requestPlanEdits'] = (
    planId,
    note,
    actorOverride
  ) => {
    const actor = makeActor(actorOverride);
    setState((prev) => {
      const plan = prev.plans.find((p) => p.id === planId);
      if (!plan) return prev;
      return {
        ...prev,
        plans: prev.plans.map((p) =>
          p.id === planId
            ? { ...p, stage: 'titles_captions', updatedAt: new Date().toISOString() }
            : p
        ),
        logs: appendLog(prev.logs, {
          clientId: plan.clientId,
          planId: plan.id,
          action: 'Client Requested Plan Revisions',
          fromStage: plan.stage,
          toStage: 'titles_captions',
          fromRole: actor.role,
          toRole: 'planner_writer',
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          note: note || 'Requested adjustments to monthly plan before Greenlight.',
        }),
      };
    });
    showToast('Returned plan to Planner / Writer for edits', 'info');
  };

  const createOrGetReviewLink: BatonContextValue['createOrGetReviewLink'] = (
    clientId,
    planId,
    pinCode
  ) => {
    const existing = state.reviewLinks.find(
      (rl) => rl.clientId === clientId && rl.planId === planId && rl.active
    );
    if (existing) return existing;

    const client = state.clients.find((c) => c.id === clientId);
    const slug = (client?.name || 'client')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 16);
    const token = `${slug}-${crypto.randomUUID().slice(0, 6)}`;
    const link: ReviewLink = {
      id: `rlink-${crypto.randomUUID().slice(0, 8)}`,
      token,
      clientId,
      planId,
      pinCode: pinCode || undefined,
      active: true,
      createdByName: currentUser?.fullName || 'Faith & Hope Team',
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      reviewLinks: [link, ...prev.reviewLinks],
    }));
    return link;
  };

  // ---------------- CONTENT PIPELINE (STEPS 4-7) ----------------
  const createAdHocPiece: BatonContextValue['createAdHocPiece'] = (input) => {
    const actor = makeActor();
    const nowIso = new Date().toISOString();
    const role = FORMAT_META[input.format].role;
    const assigneeId =
      input.assigneeId || getDefaultAssigneeForRole(state.profiles, role, input.clientId);

    const piece: ContentPiece = {
      id: `piece-${crypto.randomUUID().slice(0, 8)}`,
      clientId: input.clientId,
      title: input.title,
      platform: input.platform,
      format: input.format,
      stage: 'produce',
      holderRole: role,
      assigneeId,
      scheduledPostDate: input.scheduledPostDate,
      stageEnteredAt: nowIso,
      creativeBrief: input.creativeBrief,
      caption: input.caption,
      hashtags: input.hashtags,
      boostPlanned: input.boostPlanned,
      boostBudget: input.boostBudget,
      revisionCount: 0,
      versions: [],
      createdAt: nowIso,
    };

    setState((prev) => ({
      ...prev,
      pieces: [piece, ...prev.pieces],
      logs: appendLog(prev.logs, {
        clientId: input.clientId,
        pieceId: piece.id,
        action: 'Content Piece Created',
        toStage: 'produce',
        toRole: role,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        note: `Created "${piece.title}" (${piece.platform}) assigned to ${ROLES[role].label}.`,
      }),
    }));
    showToast(`Added "${piece.title}" to Content pipeline`);
    return piece;
  };

  const updatePieceMeta: BatonContextValue['updatePieceMeta'] = (pieceId, patch) => {
    setState((prev) => ({
      ...prev,
      pieces: prev.pieces.map((p) => (p.id === pieceId ? { ...p, ...patch } : p)),
    }));
  };

  const uploadPieceVersionAndSubmit: BatonContextValue['uploadPieceVersionAndSubmit'] = (
    pieceId,
    files,
    notes,
    submitForReview
  ) => {
    if (files.length === 0) {
      showToast('Please attach at least one deliverable file first.', 'error');
      return;
    }
    const actor = makeActor();
    const nowDate = new Date();
    const nowIso = nowDate.toISOString();

    setState((prev) => {
      const piece = prev.pieces.find((p) => p.id === pieceId);
      if (!piece) return prev;

      const nextVersionNum =
        piece.versions.reduce((max, v) => Math.max(max, v.versionNumber), 0) + 1;
      const newVersion = {
        id: `ver-${crypto.randomUUID().slice(0, 8)}`,
        pieceId,
        versionNumber: nextVersionNum,
        notes: notes || `Uploaded version ${nextVersionNum}`,
        uploadedById: actor.id,
        uploadedByName: actor.name,
        files,
        createdAt: nowIso,
      };

      const elapsed = computeElapsedHours(piece.stageEnteredAt, nowDate, prev.agencySettings);
      const nextStage = submitForReview ? 'creative_review' : piece.stage;
      const nextRole: RoleId = submitForReview ? 'head_of_creative' : piece.holderRole;
      const nextAssignee = submitForReview
        ? getDefaultAssigneeForRole(prev.profiles, 'head_of_creative', piece.clientId)
        : piece.assigneeId;

      return {
        ...prev,
        pieces: prev.pieces.map((p) =>
          p.id === pieceId
            ? {
                ...p,
                versions: [...p.versions, newVersion],
                stage: nextStage,
                holderRole: nextRole,
                assigneeId: nextAssignee,
                stageEnteredAt: submitForReview ? nowIso : p.stageEnteredAt,
              }
            : p
        ),
        logs: appendLog(prev.logs, {
          clientId: piece.clientId,
          pieceId: piece.id,
          action: submitForReview
            ? `Uploaded v${nextVersionNum} & Submitted to Creative Review`
            : `Uploaded Deliverable v${nextVersionNum}`,
          fromStage: piece.stage,
          toStage: nextStage,
          fromRole: piece.holderRole,
          toRole: nextRole,
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          durationHours: Math.round(elapsed * 10) / 10,
          note: notes || `Attached ${files.length} file(s) as v${nextVersionNum}.`,
        }),
      };
    });

    showToast(
      submitForReview
        ? 'Deliverable uploaded and baton passed to Head of Creative!'
        : 'Deliverable version saved.'
    );
  };

  const approvePieceStage: BatonContextValue['approvePieceStage'] = (
    pieceId,
    note,
    approverOverride
  ) => {
    const actor = makeActor(approverOverride);
    const nowDate = new Date();
    const nowIso = nowDate.toISOString();

    setState((prev) => {
      const piece = prev.pieces.find((p) => p.id === pieceId);
      if (!piece) return prev;
      const meta = PIECE_STAGE_META[piece.stage];
      if (!meta.nextStage) return prev;

      const nextStage = meta.nextStage;
      const nextRole = PIECE_STAGE_META[nextStage].defaultRole || 'publisher';
      const nextAssignee = getDefaultAssigneeForRole(prev.profiles, nextRole, piece.clientId);
      const elapsed = computeElapsedHours(piece.stageEnteredAt, nowDate, prev.agencySettings);

      const latestVersion = [...piece.versions].sort(
        (a, b) => b.versionNumber - a.versionNumber
      )[0];

      const lockedPostingPack =
        piece.stage === 'client_approval' && latestVersion
          ? {
              versionNumber: latestVersion.versionNumber,
              files: latestVersion.files,
              caption: piece.caption,
              hashtags: piece.hashtags,
              lockedAt: nowIso,
              approvedByName: actor.name,
            }
          : piece.lockedPostingPack;

      return {
        ...prev,
        pieces: prev.pieces.map((p) =>
          p.id === pieceId
            ? {
                ...p,
                stage: nextStage,
                holderRole: nextRole,
                assigneeId: nextAssignee,
                stageEnteredAt: nowIso,
                lockedPostingPack,
              }
            : p
        ),
        logs: appendLog(prev.logs, {
          clientId: piece.clientId,
          pieceId: piece.id,
          action:
            piece.stage === 'client_approval'
              ? `Client Approved — Posting Pack v${latestVersion?.versionNumber || 1} Locked`
              : `Approved ${PIECE_STAGE_META[piece.stage].label}`,
          fromStage: piece.stage,
          toStage: nextStage,
          fromRole: piece.holderRole,
          toRole: nextRole,
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          durationHours: Math.round(elapsed * 10) / 10,
          note:
            note ||
            `Approved and passed baton to ${ROLES[nextRole].label}.`,
        }),
      };
    });

    showToast('Approved! Baton passed to the next stage.');
  };

  const requestPieceRevision: BatonContextValue['requestPieceRevision'] = (
    pieceId,
    feedback,
    actorOverride
  ) => {
    if (!feedback.trim()) {
      showToast('Please enter revision notes before returning the baton.', 'error');
      return;
    }
    const actor = makeActor(actorOverride);
    const nowDate = new Date();
    const nowIso = nowDate.toISOString();

    setState((prev) => {
      const piece = prev.pieces.find((p) => p.id === pieceId);
      if (!piece) return prev;

      const creativeRole = FORMAT_META[piece.format].role;
      const creativeAssignee = getDefaultAssigneeForRole(
        prev.profiles,
        creativeRole,
        piece.clientId
      );
      const elapsed = computeElapsedHours(piece.stageEnteredAt, nowDate, prev.agencySettings);

      return {
        ...prev,
        pieces: prev.pieces.map((p) =>
          p.id === pieceId
            ? {
                ...p,
                stage: 'produce',
                holderRole: creativeRole,
                assigneeId: creativeAssignee,
                stageEnteredAt: nowIso,
                revisionCount: p.revisionCount + 1,
                lockedPostingPack: undefined,
              }
            : p
        ),
        logs: appendLog(prev.logs, {
          clientId: piece.clientId,
          pieceId: piece.id,
          action: `Revision Requested (${PIECE_STAGE_META[piece.stage].label})`,
          fromStage: piece.stage,
          toStage: 'produce',
          fromRole: piece.holderRole,
          toRole: creativeRole,
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          durationHours: Math.round(elapsed * 10) / 10,
          note: feedback.trim(),
        }),
      };
    });

    showToast('Revision feedback logged. Baton returned to creative production.', 'info');
  };

  const markPieceAsPosted: BatonContextValue['markPieceAsPosted'] = (
    pieceId,
    livePostLink,
    postedAtIso
  ) => {
    const trimmed = livePostLink.trim();
    if (!/^https?:\/\/\S+/i.test(trimmed)) {
      return {
        ok: false,
        error: 'Please enter a valid Live post link starting with http:// or https://',
      };
    }
    if (!postedAtIso) {
      return { ok: false, error: 'Please specify the Posted at date & time.' };
    }

    const actor = makeActor();
    const nowDate = new Date();

    setState((prev) => {
      const piece = prev.pieces.find((p) => p.id === pieceId);
      if (!piece) return prev;
      const elapsed = computeElapsedHours(piece.stageEnteredAt, nowDate, prev.agencySettings);
      const postedDateOnly = postedAtIso.slice(0, 10);
      const onSchedule = postedDateOnly <= piece.scheduledPostDate;

      return {
        ...prev,
        pieces: prev.pieces.map((p) =>
          p.id === pieceId
            ? {
                ...p,
                stage: 'posted',
                holderRole: 'publisher',
                livePostLink: trimmed,
                postedAt: postedAtIso,
                postedOnSchedule: onSchedule,
              }
            : p
        ),
        logs: appendLog(prev.logs, {
          clientId: piece.clientId,
          pieceId: piece.id,
          action: 'Marked as Posted',
          fromStage: piece.stage,
          toStage: 'posted',
          fromRole: 'publisher',
          toRole: 'publisher',
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          durationHours: Math.round(elapsed * 10) / 10,
          note: `Published live (${trimmed}). On schedule: ${onSchedule ? 'Yes' : 'Late'}.`,
        }),
      };
    });

    showToast('Post marked live! Recorded in BATON and ready for month-end reporting.');
    return { ok: true };
  };

  const recordBoostMetrics: BatonContextValue['recordBoostMetrics'] = (pieceId, metrics) => {
    const actor = makeActor();
    setState((prev) => {
      const piece = prev.pieces.find((p) => p.id === pieceId);
      if (!piece) return prev;
      return {
        ...prev,
        pieces: prev.pieces.map((p) => (p.id === pieceId ? { ...p, ...metrics } : p)),
        logs: appendLog(prev.logs, {
          clientId: piece.clientId,
          pieceId: piece.id,
          action: 'Boost Results Updated',
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          note: `Logged spend ${metrics.boostSpend.toLocaleString()}, reach ${metrics.boostReach.toLocaleString()}, clicks ${metrics.boostClicks.toLocaleString()}.`,
        }),
      };
    });
    showToast('Boost & campaign metrics saved');
  };

  // ---------------- FINANCE & AUTO-RECEIPTS ----------------
  const recordInvoicePayment: BatonContextValue['recordInvoicePayment'] = (input) => {
    const inv = state.invoices.find((i) => i.id === input.invoiceId);
    if (!inv || input.amount <= 0) return null;

    const actor = makeActor();
    const nowDate = new Date();
    const paidAtIso = input.paidAt || nowDate.toISOString();
    const newPaidTotal = Math.min(inv.totalAmount, inv.amountPaid + input.amount);
    const balanceAfter = Math.max(0, inv.totalAmount - newPaidTotal);
    const nextStatus = balanceAfter === 0 ? 'paid' : 'partially_paid';

    const payment: PaymentRecord = {
      id: `pay-${crypto.randomUUID().slice(0, 8)}`,
      invoiceId: inv.id,
      clientId: inv.clientId,
      amount: input.amount,
      paymentMethod: input.paymentMethod,
      reference: input.reference.trim() || `REF-${Date.now().toString().slice(-6)}`,
      paidAt: paidAtIso,
      recordedByName: actor.name,
      createdAt: nowDate.toISOString(),
    };

    const receiptSeq = 2001 + state.receipts.length;
    const receipt: Receipt = {
      id: `rcp-${crypto.randomUUID().slice(0, 8)}`,
      receiptNumber: `RCP-${nowDate.getFullYear()}-${receiptSeq}`,
      paymentId: payment.id,
      invoiceId: inv.id,
      clientId: inv.clientId,
      currency: inv.currency,
      amount: input.amount,
      balanceAfter,
      paymentMethod: input.paymentMethod,
      reference: payment.reference,
      issuedAt: nowDate.toISOString(),
      issuedByName: `BATON Auto-Receipt · ${actor.name}`,
    };

    setState((prev) => ({
      ...prev,
      invoices: prev.invoices.map((item) =>
        item.id === inv.id
          ? { ...item, amountPaid: newPaidTotal, status: nextStatus }
          : item
      ),
      payments: [payment, ...prev.payments],
      receipts: [receipt, ...prev.receipts],
      logs: appendLog(prev.logs, {
        clientId: inv.clientId,
        action: `Payment Recorded & Receipt ${receipt.receiptNumber} Auto-Issued`,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        note: `Recorded ${inv.currency} ${input.amount.toLocaleString()} against ${inv.invoiceNumber}. Auto-issued ${receipt.receiptNumber}.`,
      }),
    }));

    showToast(`Payment recorded! Auto-issued ${receipt.receiptNumber}.`);
    return { payment, receipt };
  };

  // ---------------- CAMPAIGN REPORTS ----------------
  const generateOrUpdateCampaignReport: BatonContextValue['generateOrUpdateCampaignReport'] = (
    input
  ) => {
    const client = state.clients.find((c) => c.id === input.clientId);
    const actor = makeActor();
    const monthPieces = state.pieces.filter(
      (p) =>
        p.clientId === input.clientId &&
        (p.scheduledPostDate.startsWith(input.monthKey) ||
          (p.postedAt && p.postedAt.startsWith(input.monthKey)))
    );

    const posted = monthPieces.filter((p) => p.stage === 'posted');
    const onSched = posted.filter((p) => p.postedOnSchedule !== false).length;
    const onSchedPct = posted.length > 0 ? Math.round((onSched / posted.length) * 100) : 100;

    const totalBoostBudget = monthPieces.reduce((s, p) => s + (p.boostBudget || 0), 0);
    const totalBoostSpend = posted.reduce((s, p) => s + (p.boostSpend || 0), 0);
    const totalReach = posted.reduce((s, p) => s + (p.boostReach || 0), 0);
    const totalImpressions = posted.reduce((s, p) => s + (p.boostImpressions || 0), 0);
    const totalEngagements = posted.reduce((s, p) => s + (p.boostEngagements || 0), 0);
    const totalClicks = posted.reduce((s, p) => s + (p.boostClicks || 0), 0);
    const totalConversions = posted.reduce((s, p) => s + (p.boostConversions || 0), 0);

    const existing = state.reports.find(
      (r) => r.clientId === input.clientId && r.monthKey === input.monthKey
    );

    const report: CampaignReport = {
      id: existing?.id || `rep-${crypto.randomUUID().slice(0, 8)}`,
      clientId: input.clientId,
      monthKey: input.monthKey,
      title: `${input.monthKey} Campaign Report — ${client?.name || 'Client'}`,
      executiveSummary: input.executiveSummary,
      plannedCount: monthPieces.length,
      postedCount: posted.length,
      onScheduleCount: onSched,
      onSchedulePercent: onSchedPct,
      totalBoostBudget,
      totalBoostSpend,
      totalReach,
      totalImpressions,
      totalEngagements,
      totalClicks,
      totalConversions,
      publishedToClient: existing?.publishedToClient ?? false,
      publishedAt: existing?.publishedAt,
      createdByName: actor.name,
      createdAt: existing?.createdAt || new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      reports: existing
        ? prev.reports.map((r) => (r.id === existing.id ? report : r))
        : [report, ...prev.reports],
      logs: appendLog(prev.logs, {
        clientId: input.clientId,
        action: 'Month-End Campaign Report Compiled',
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        note: `Compiled ${report.title} (${report.postedCount}/${report.plannedCount} posted).`,
      }),
    }));

    showToast('Campaign report compiled from live BATON records!');
    return report;
  };

  const publishCampaignReport: BatonContextValue['publishCampaignReport'] = (reportId) => {
    const actor = makeActor();
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const target = prev.reports.find((r) => r.id === reportId);
      if (!target) return prev;
      return {
        ...prev,
        reports: prev.reports.map((r) =>
          r.id === reportId ? { ...r, publishedToClient: true, publishedAt: nowIso } : r
        ),
        logs: appendLog(prev.logs, {
          clientId: target.clientId,
          action: 'Campaign Report Published to Client Portal',
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          note: `Published "${target.title}" to Client Portal.`,
        }),
      };
    });
    showToast('Report published to Client Portal');
  };

  // ---------------- DAILY REMINDERS ----------------
  const sendReminder: BatonContextValue['sendReminder'] = async (input) => {
    const actor = makeActor();
    let status = 'delivered';

    if (input.channel === 'email' && state.agencySettings.reminderWebhookUrl) {
      try {
        const res = await fetch(state.agencySettings.reminderWebhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: input.recipientEmail,
            recipientName: input.recipientName,
            subject: input.subject,
            html: `<p>Hi ${input.recipientName},</p><p>${input.summary}</p><p>— BATON · Faith & Hope</p>`,
          }),
        });
        const data = await res.json();
        status = data?.sent ? 'email_sent' : 'logged_in_app (email key unset)';
      } catch {
        status = 'logged_in_app (offline)';
      }
    }

    const log: ReminderLog = {
      id: `rem-${crypto.randomUUID().slice(0, 8)}`,
      recipientEmail: input.recipientEmail,
      recipientName: input.recipientName,
      recipientRole: input.recipientRole,
      subject: input.subject,
      summary: input.summary,
      channel: input.channel,
      deliveryStatus: status,
      sentByName: actor.name,
      createdAt: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      reminders: [log, ...prev.reminders],
    }));

    showToast(`Reminder dispatched to ${input.recipientName}`);
    return log;
  };

  // ---------------- TEAM & AGENCY SETUP ----------------
  const approveTeamUser: BatonContextValue['approveTeamUser'] = (
    userId,
    roles,
    assignedClientIds
  ) => {
    const actor = makeActor();
    setState((prev) => {
      const target = prev.profiles.find((p) => p.id === userId);
      if (!target) return prev;
      return {
        ...prev,
        profiles: prev.profiles.map((p) =>
          p.id === userId
            ? {
                ...p,
                approvalStatus: 'approved',
                roles: roles.length > 0 ? roles : ['planner_writer'],
                assignedClientIds,
              }
            : p
        ),
        logs: appendLog(prev.logs, {
          action: 'Team Member Approved',
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          note: `Approved ${target.fullName} with role(s): ${roles.map((r) => ROLES[r].label).join(', ')}.`,
        }),
      };
    });
    showToast('Team member approved & roles assigned!');
  };

  const rejectTeamUser: BatonContextValue['rejectTeamUser'] = (userId) => {
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === userId ? { ...p, approvalStatus: 'rejected' } : p
      ),
    }));
    showToast('User access declined', 'info');
  };

  const updateTeamUser: BatonContextValue['updateTeamUser'] = (userId, patch) => {
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => (p.id === userId ? { ...p, ...patch } : p)),
    }));
    showToast('Team member permissions updated');
  };

  const inviteTeamUser: BatonContextValue['inviteTeamUser'] = (input) => {
    const parts = input.fullName.trim().split(/\s+/);
    const initials = parts
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('');
    const user: UserProfile = {
      id: `user-${crypto.randomUUID().slice(0, 8)}`,
      email: input.email.trim().toLowerCase(),
      fullName: input.fullName.trim(),
      jobTitle: input.jobTitle.trim() || 'Agency Specialist',
      roles: input.roles.length > 0 ? input.roles : ['planner_writer'],
      approvalStatus: 'approved',
      assignedClientIds: input.assignedClientIds,
      avatarInitials: initials || 'FH',
      passwordDemo: 'baton123',
      createdAt: new Date().toISOString(),
    };
    const actor = makeActor();
    setState((prev) => ({
      ...prev,
      profiles: [...prev.profiles, user],
      logs: appendLog(prev.logs, {
        action: 'Team Member Added',
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        note: `Added ${user.fullName} (${user.email}).`,
      }),
    }));
    showToast(`Added ${user.fullName} to BATON`);
    return user;
  };

  const updateAgencySettings: BatonContextValue['updateAgencySettings'] = (patch) => {
    const actor = makeActor();
    setState((prev) => ({
      ...prev,
      agencySettings: {
        ...prev.agencySettings,
        ...patch,
        updatedAt: new Date().toISOString(),
      },
      logs: appendLog(prev.logs, {
        action: 'Agency Setup Updated',
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        note: 'Updated SLA limits, billing defaults, or agency configuration.',
      }),
    }));
    showToast('Agency setup saved');
  };

  const resetDemoWorkspace = () => {
    const fresh = resetLocalState();
    setState(fresh);
    setSession({ userId: 'user-chatura', activeRole: 'admin_ceo' });
    showToast('Workspace reset to default Faith & Hope demo data', 'info');
  };

  const value: BatonContextValue = {
    state,
    now,
    currentUser,
    activeRole,
    supabaseStatus,
    toast,
    clearToast,
    showToast,
    signInWithEmail,
    registerTeamMember,
    quickDemoLogin,
    switchActiveRole,
    signOut,
    createClient,
    updateClient,
    addClientFile,
    createPlan,
    updatePlan,
    advancePlanStage,
    addPlanItem,
    updatePlanItem,
    deletePlanItem,
    greenlightPlan,
    requestPlanEdits,
    createOrGetReviewLink,
    createAdHocPiece,
    updatePieceMeta,
    uploadPieceVersionAndSubmit,
    approvePieceStage,
    requestPieceRevision,
    markPieceAsPosted,
    recordBoostMetrics,
    recordInvoicePayment,
    generateOrUpdateCampaignReport,
    publishCampaignReport,
    sendReminder,
    approveTeamUser,
    rejectTeamUser,
    updateTeamUser,
    inviteTeamUser,
    updateAgencySettings,
    resetDemoWorkspace,
  };

  return <BatonContext.Provider value={value}>{children}</BatonContext.Provider>;
};

export function useBaton() {
  const ctx = useContext(BatonContext);
  if (!ctx) throw new Error('useBaton must be used inside BatonProvider');
  return ctx;
}
