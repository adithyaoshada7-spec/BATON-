import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { computeElapsedHours } from '../lib/sla';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  buildInvoiceFromPlan,
  loadLocalSession,
  loadLocalState,
  resetLocalState,
  saveLocalSession,
  saveLocalState,
} from '../services/batonStore';
import {
  createEmptyProductionState,
  deletePlanItemRow,
  fetchFullSupabaseState,
  fetchProfileWithRawMeta,
  insertClientFileRow,
  insertHandoffLogRow,
  insertPieceVersionRow,
  insertPlanItemRow,
  insertReminderLogRow,
  persistGreenlightResult,
  persistInvoicePayment,
  updatePlanItemRow,
  updateProfileRow,
  updateReviewLinkRow,
  upsertAgencySettingsRow,
  upsertCampaignReportRow,
  upsertClientRow,
  upsertPieceRow,
  upsertPlanRow,
  upsertReviewLinkRow,
} from '../services/supabaseRepository';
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
  StoredFileRef,
  UserProfile,
  getRoleLabel,
  INTERNAL_AGENCY_ROLES,
  normalizeRoleId,
} from '../types/baton';

interface AuthSessionState {
  userId: string;
  activeRole: RoleId;
}

interface BatonContextValue {
  state: BatonDatabaseState;
  now: Date;
  currentUser: UserProfile | null;
  activeRole: RoleId;
  authLoading: boolean;
  syncing: boolean;
  supabaseStatus: { configured: boolean; connected: boolean };
  toast: { id: string; message: string; type: 'success' | 'error' | 'info' } | null;
  clearToast: () => void;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  refreshFromCloud: () => Promise<void>;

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
  regenerateReviewLinkPin: (linkId: string) => ReviewLink | null;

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

function generateReviewPin(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export const BatonProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<BatonDatabaseState>(() =>
    isSupabaseConfigured ? createEmptyProductionState() : loadLocalState()
  );
  const [now, setNow] = useState<Date>(() => new Date());
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);
  const [syncing, setSyncing] = useState<boolean>(false);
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
    if (isSupabaseConfigured) {
      // Never auto-login in production Supabase mode
      return null;
    }
    const explicitlySignedOut = localStorage.getItem(SIGNED_OUT_FLAG_KEY) === '1';
    if (explicitlySignedOut) return null;
    const saved = loadLocalSession();
    if (saved) {
      return {
        userId: saved.userId,
        activeRole: normalizeRoleId(saved.activeRole) || 'admin_ceo',
      };
    }
    return {
      userId: 'user-chatura',
      activeRole: 'admin_ceo',
    };
  });

  const lastSyncAtRef = useRef<number>(0);
  const planDebounceRef = useRef<Map<string, number>>(new Map());
  const clientDebounceRef = useRef<Map<string, number>>(new Map());

  const showToast = useCallback(
    (message: string, type: 'success' | 'error' | 'info' = 'success') => {
      const id = crypto.randomUUID();
      setToast({ id, message, type });
      setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 4500);
    },
    []
  );

  const clearToast = useCallback(() => setToast(null), []);

  const runCloudWrite = useCallback(
    (promise: Promise<string | null>, label: string) => {
      if (!isSupabaseConfigured) return;
      promise
        .then((errMsg) => {
          if (errMsg) {
            showToast(`Cloud sync error (${label}): ${errMsg}`, 'error');
          }
        })
        .catch((err) => {
          showToast(
            `Cloud sync error (${label}): ${err instanceof Error ? err.message : 'Unknown error'}`,
            'error'
          );
        });
    },
    [showToast]
  );

  const refreshFromCloud = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return;
    setSyncing(true);
    try {
      const cloudState = await fetchFullSupabaseState();
      setState(cloudState);
      setSupabaseStatus({ configured: true, connected: true });
      lastSyncAtRef.current = Date.now();
    } catch (err) {
      console.error('[BATON] Cloud hydration failed:', err);
      setSupabaseStatus({ configured: true, connected: false });
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const loadAndHealAuthenticatedProfile = useCallback(
    async (userId: string): Promise<UserProfile | null> => {
      const result = await fetchProfileWithRawMeta(userId);
      if (!result) return null;

      let { profile } = result;
      if (result.needsRoleHeal) {
        const healedRoles = profile.roles.includes('admin_ceo')
          ? INTERNAL_AGENCY_ROLES
          : profile.roles;
        const healErr = await updateProfileRow(profile.id, { roles: healedRoles });
        if (!healErr) {
          profile = { ...profile, roles: healedRoles };
        }
      }
      return profile;
    },
    []
  );

  // Hydrate authenticated Supabase session on mount and listen to auth changes
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    const sb = supabase;
    let active = true;

    const hydrateAuthenticatedUser = async (userId: string) => {
      const profile = await loadAndHealAuthenticatedProfile(userId);
      if (!active) return;

      if (!profile || profile.approvalStatus !== 'approved') {
        await sb.auth.signOut().catch(() => {});
        if (!active) return;
        setSession(null);
        setState(createEmptyProductionState());
        setAuthLoading(false);
        return;
      }

      const saved = loadLocalSession();
      const normalizedSavedRole = normalizeRoleId(saved?.activeRole);
      const restoredRole =
        saved &&
        saved.userId === profile.id &&
        normalizedSavedRole &&
        profile.roles.includes(normalizedSavedRole)
          ? normalizedSavedRole
          : profile.roles[0] || 'planner_writer';

      await refreshFromCloud();
      if (!active) return;
      setSession({ userId: profile.id, activeRole: restoredRole });
      setAuthLoading(false);
    };

    sb.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        if (data.session?.user) {
          hydrateAuthenticatedUser(data.session.user.id);
        } else {
          setSession(null);
          setAuthLoading(false);
        }
      })
      .catch(() => {
        if (active) setAuthLoading(false);
      });

    const { data: subscription } = sb.auth.onAuthStateChange((event, authSession) => {
      if (!active) return;
      if (event === 'SIGNED_OUT' || !authSession?.user) {
        setSession(null);
        setState(createEmptyProductionState());
        setSupabaseStatus({ configured: true, connected: false });
        setAuthLoading(false);
        return;
      }
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        hydrateAuthenticatedUser(authSession.user.id);
      }
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, [refreshFromCloud, loadAndHealAuthenticatedProfile]);

  // Auto-refresh on window focus & live Supabase Realtime updates when signed in
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !session) return;

    const onFocus = () => {
      if (Date.now() - lastSyncAtRef.current > 10_000) {
        refreshFromCloud();
      }
    };
    window.addEventListener('focus', onFocus);

    const channel = supabase
      .channel('baton-live-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'content_plans' },
        () => {
          refreshFromCloud();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'content_pieces' },
        () => {
          refreshFromCloud();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'handoff_logs' },
        () => {
          refreshFromCloud();
        }
      )
      .subscribe();

    return () => {
      window.removeEventListener('focus', onFocus);
      supabase?.removeChannel(channel);
    };
  }, [session, refreshFromCloud]);

  // Persist local demo state ONLY when Supabase is not configured
  useEffect(() => {
    if (!isSupabaseConfigured) {
      saveLocalState(state);
    }
  }, [state]);

  useEffect(() => {
    if (session) {
      saveLocalSession({ userId: session.userId, activeRole: session.activeRole });
      localStorage.removeItem(SIGNED_OUT_FLAG_KEY);
    } else {
      saveLocalSession(null);
    }
  }, [session]);

  const currentUser = useMemo(() => {
    if (!session) return null;
    return state.profiles.find((p) => p.id === session.userId) || null;
  }, [session, state.profiles]);

  const activeRole: RoleId = useMemo(() => {
    if (!currentUser || !session) return 'admin_ceo';
    const normalized = normalizeRoleId(session.activeRole);
    if (normalized && currentUser.roles.includes(normalized)) {
      return normalized;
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
        p.id !== currentUser?.id
    );
    if (staff) return staff.id;
    const anyMatch = profiles.find(
      (p) => p.approvalStatus === 'approved' && p.roles.includes(role)
    );
    if (anyMatch) return anyMatch.id;
    const anyAdmin = profiles.find(
      (p) => p.approvalStatus === 'approved' && p.roles.includes('admin_ceo')
    );
    return anyAdmin?.id || currentUser?.id || '';
  };

  const makeActor = (override?: { name: string; role: RoleId }) => {
    if (override) {
      return {
        id: 'external-reviewer',
        name: override.name,
        role: override.role,
      };
    }
    return {
      id: currentUser?.id || 'external-reviewer',
      name: currentUser?.fullName || 'Faith & Hope User',
      role: activeRole,
    };
  };

  const appendLog = (
    logs: HandoffLog[],
    entry: Omit<HandoffLog, 'id' | 'createdAt'>
  ): { nextLogs: HandoffLog[]; createdLog: HandoffLog } => {
    const createdLog: HandoffLog = {
      ...entry,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    };
    return { nextLogs: [createdLog, ...logs], createdLog };
  };

  // ---------------- AUTH & ROLE ----------------
  const signInWithEmail = async (email: string, password: string) => {
    const normalized = email.trim().toLowerCase();

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalized,
        password,
      });
      if (error || !data.user) {
        return { ok: false, error: error?.message || 'Invalid email or password.' };
      }

      const profile = await loadAndHealAuthenticatedProfile(data.user.id);
      if (!profile) {
        await supabase.auth.signOut().catch(() => {});
        return {
          ok: false,
          error: 'No BATON profile record found for this user. Contact your Admin.',
        };
      }
      if (profile.approvalStatus === 'pending') {
        await supabase.auth.signOut().catch(() => {});
        return {
          ok: false,
          error: 'Step 2 in progress: Your account is waiting for Admin approval and role assignment.',
        };
      }
      if (profile.approvalStatus === 'rejected') {
        await supabase.auth.signOut().catch(() => {});
        return { ok: false, error: 'Your registration was declined by the agency admin.' };
      }

      await refreshFromCloud();
      setSession({
        userId: profile.id,
        activeRole: profile.roles[0] || 'planner_writer',
      });
      showToast(`Welcome back to BATON, ${profile.fullName.split(' ')[0]}!`);
      return { ok: true };
    }

    const user = state.profiles.find((p) => p.email.toLowerCase() === normalized);
    if (!user) {
      return {
        ok: false,
        error: 'No account found with that work email. Register first or use Quick Demo Access.',
      };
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

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: normalized,
        password: input.password,
        options: {
          data: {
            full_name: input.fullName.trim(),
            job_title: input.jobTitle.trim(),
          },
        },
      });
      if (error) {
        return { ok: false, message: error.message };
      }
      if (data.user && data.session) {
        const profile = await loadAndHealAuthenticatedProfile(data.user.id);
        if (profile?.approvalStatus === 'approved') {
          await refreshFromCloud();
          setSession({
            userId: profile.id,
            activeRole: profile.roles[0] || 'admin_ceo',
          });
          showToast('First Admin workspace initialized! Opening BATON...');
          return {
            ok: true,
            message: 'First Admin account created and auto-approved! Signing you in...',
          };
        }
        await supabase.auth.signOut().catch(() => {});
        return {
          ok: true,
          message:
            'Step 1 complete! Your account is now in the Team & access approval queue. Once approved by an Admin, you can sign in.',
        };
      }
      return {
        ok: true,
        message:
          'Registration submitted! Confirm your email if prompted, then ask your BATON Admin to approve your account in Team & access.',
      };
    }

    if (state.profiles.some((p) => p.email.toLowerCase() === normalized)) {
      return { ok: false, message: 'An account with that email already exists.' };
    }

    const parts = input.fullName.trim().split(/\s+/);
    const initials = parts
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('');

    const newProfile: UserProfile = {
      id: crypto.randomUUID(),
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

    setState((prev) => {
      const { nextLogs } = appendLog(prev.logs, {
        action: 'New Team Registration Submitted',
        actorId: newProfile.id,
        actorName: newProfile.fullName,
        actorRole: 'planner_writer',
        note: `Registered with ${newProfile.email}. Pending Admin approval & role assignment.`,
      });
      return {
        ...prev,
        profiles: [...prev.profiles, newProfile],
        logs: nextLogs,
      };
    });

    return {
      ok: true,
      message:
        'Step 1 complete! Your account is now in the Team & access approval queue. Once approved by an Admin, you can sign in.',
    };
  };

  const quickDemoLogin = (userId: string, role?: RoleId) => {
    if (isSupabaseConfigured) return;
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
    showToast(`Now working as ${getRoleLabel(role)}`, 'info');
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
      id: crypto.randomUUID(),
      active: true,
      createdAt: new Date().toISOString(),
    };
    const actor = makeActor();
    let createdLog: HandoffLog | null = null;
    let updatedCurrentProfile: UserProfile | null = null;

    setState((prev) => {
      const { nextLogs, createdLog: logEntry } = appendLog(prev.logs, {
        clientId: newClient.id,
        action: 'Client Home Created',
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        note: `Created client workspace for ${newClient.name} (${newClient.billingModel}, ${newClient.currency}).`,
      });
      createdLog = logEntry;
      const nextProfiles = prev.profiles.map((p) => {
        if (currentUser && p.id === currentUser.id) {
          updatedCurrentProfile = {
            ...p,
            assignedClientIds: [...p.assignedClientIds, newClient.id],
          };
          return updatedCurrentProfile;
        }
        return p;
      });
      return {
        ...prev,
        clients: [newClient, ...prev.clients],
        profiles: nextProfiles,
        logs: nextLogs,
      };
    });

    runCloudWrite(upsertClientRow(newClient), 'createClient');
    if (updatedCurrentProfile) {
      runCloudWrite(
        updateProfileRow((updatedCurrentProfile as UserProfile).id, {
          assignedClientIds: (updatedCurrentProfile as UserProfile).assignedClientIds,
        }),
        'assignClientToCreator'
      );
    }
    if (createdLog) {
      runCloudWrite(insertHandoffLogRow(createdLog), 'createClientLog');
    }

    showToast(`Created client home for ${newClient.name}`);
    return newClient;
  };

  const updateClient: BatonContextValue['updateClient'] = (clientId, patch) => {
    let updatedClient: Client | null = null;
    setState((prev) => ({
      ...prev,
      clients: prev.clients.map((c) => {
        if (c.id === clientId) {
          updatedClient = { ...c, ...patch };
          return updatedClient;
        }
        return c;
      }),
    }));

    if (isSupabaseConfigured && updatedClient) {
      const target = updatedClient;
      const existingTimer = clientDebounceRef.current.get(clientId);
      if (existingTimer) window.clearTimeout(existingTimer);
      const timer = window.setTimeout(() => {
        runCloudWrite(upsertClientRow(target), 'updateClient');
      }, 500);
      clientDebounceRef.current.set(clientId, timer);
    }
  };

  const addClientFile: BatonContextValue['addClientFile'] = (clientId, fileRef, category) => {
    const actor = makeActor();
    const record: ClientFile = {
      ...fileRef,
      clientId,
      category,
    };
    let createdLog: HandoffLog | null = null;

    setState((prev) => {
      const { nextLogs, createdLog: logEntry } = appendLog(prev.logs, {
        clientId,
        action: 'Brand File Uploaded',
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        note: `Uploaded ${fileRef.fileName} (${category.replace('_', ' ')}).`,
      });
      createdLog = logEntry;
      return {
        ...prev,
        clientFiles: [record, ...prev.clientFiles],
        logs: nextLogs,
      };
    });

    runCloudWrite(insertClientFileRow(record, currentUser?.id), 'addClientFile');
    if (createdLog) {
      runCloudWrite(insertHandoffLogRow(createdLog), 'addClientFileLog');
    }
    showToast(`Uploaded ${fileRef.fileName}`);
  };

  // ---------------- CONTENT PLANS (STEPS 1-3) ----------------
  const createPlan: BatonContextValue['createPlan'] = (input) => {
    const actor = makeActor();
    const nowIso = new Date().toISOString();
    const plan: ContentPlan = {
      id: crypto.randomUUID(),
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
    let createdLog: HandoffLog | null = null;

    setState((prev) => {
      const { nextLogs, createdLog: logEntry } = appendLog(prev.logs, {
        clientId: input.clientId,
        planId: plan.id,
        action: 'Monthly Plan Created',
        toStage: 'brief',
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        note: `Started monthly plan "${plan.title}".`,
      });
      createdLog = logEntry;
      return {
        ...prev,
        plans: [plan, ...prev.plans],
        logs: nextLogs,
      };
    });

    runCloudWrite(upsertPlanRow(plan), 'createPlan');
    if (createdLog) {
      runCloudWrite(insertHandoffLogRow(createdLog), 'createPlanLog');
    }
    showToast(`Created plan "${plan.title}"`);
    return plan;
  };

  const updatePlan: BatonContextValue['updatePlan'] = (planId, patch) => {
    let updatedPlan: ContentPlan | null = null;
    setState((prev) => ({
      ...prev,
      plans: prev.plans.map((pl) => {
        if (pl.id === planId) {
          updatedPlan = { ...pl, ...patch, updatedAt: new Date().toISOString() };
          return updatedPlan;
        }
        return pl;
      }),
    }));

    if (isSupabaseConfigured && updatedPlan) {
      const target = updatedPlan;
      const existingTimer = planDebounceRef.current.get(planId);
      if (existingTimer) window.clearTimeout(existingTimer);
      const timer = window.setTimeout(() => {
        runCloudWrite(upsertPlanRow(target), 'updatePlan');
      }, 500);
      planDebounceRef.current.set(planId, timer);
    }
  };

  const advancePlanStage: BatonContextValue['advancePlanStage'] = (planId, targetStage, note) => {
    const actor = makeActor();
    let updatedPlan: ContentPlan | null = null;
    let createdLog: HandoffLog | null = null;

    setState((prev) => {
      const target = prev.plans.find((p) => p.id === planId);
      if (!target) return prev;
      updatedPlan = { ...target, stage: targetStage, updatedAt: new Date().toISOString() };
      const { nextLogs, createdLog: logEntry } = appendLog(prev.logs, {
        clientId: target.clientId,
        planId: target.id,
        action: 'Plan Baton Passed',
        fromStage: target.stage,
        toStage: targetStage,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        note: note || `Moved monthly plan from ${target.stage} to ${targetStage}.`,
      });
      createdLog = logEntry;
      return {
        ...prev,
        plans: prev.plans.map((p) => (p.id === planId ? updatedPlan! : p)),
        logs: nextLogs,
      };
    });

    if (updatedPlan) {
      runCloudWrite(upsertPlanRow(updatedPlan), 'advancePlanStage');
    }
    if (createdLog) {
      runCloudWrite(insertHandoffLogRow(createdLog), 'advancePlanStageLog');
    }
    showToast(`Plan advanced to ${targetStage.replace('_', ' ')}`);
  };

  const addPlanItem: BatonContextValue['addPlanItem'] = (planId, item) => {
    const newItem: PlanItem = {
      ...item,
      id: crypto.randomUUID(),
      planId,
    };
    let sortOrder = 0;

    setState((prev) => ({
      ...prev,
      plans: prev.plans.map((p) => {
        if (p.id === planId) {
          sortOrder = p.items.length;
          return { ...p, items: [...p.items, newItem], updatedAt: new Date().toISOString() };
        }
        return p;
      }),
    }));

    runCloudWrite(insertPlanItemRow(newItem, sortOrder), 'addPlanItem');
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
    runCloudWrite(updatePlanItemRow(itemId, patch), 'updatePlanItem');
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
    runCloudWrite(deletePlanItemRow(itemId), 'deletePlanItem');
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
        id: crypto.randomUUID(),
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

    const updatedPlan: ContentPlan = {
      ...plan,
      stage: 'greenlit',
      greenlitAt: nowIso,
      greenlitByName: actor.name,
      updatedAt: nowIso,
    };

    let createdLog: HandoffLog | null = null;
    setState((prev) => {
      const { nextLogs, createdLog: logEntry } = appendLog(prev.logs, {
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
      });
      createdLog = logEntry;
      return {
        ...prev,
        plans: prev.plans.map((p) => (p.id === planId ? updatedPlan : p)),
        pieces: [...spawnedPieces, ...prev.pieces],
        invoices: [invoice, ...prev.invoices],
        logs: nextLogs,
      };
    });

    if (createdLog) {
      runCloudWrite(
        persistGreenlightResult({
          plan: updatedPlan,
          spawnedPieces,
          invoice,
          log: createdLog,
        }),
        'greenlightPlan'
      );
    }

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
    let updatedPlan: ContentPlan | null = null;
    let createdLog: HandoffLog | null = null;

    setState((prev) => {
      const plan = prev.plans.find((p) => p.id === planId);
      if (!plan) return prev;
      updatedPlan = {
        ...plan,
        stage: 'titles_captions',
        updatedAt: new Date().toISOString(),
      };
      const { nextLogs, createdLog: logEntry } = appendLog(prev.logs, {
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
      });
      createdLog = logEntry;
      return {
        ...prev,
        plans: prev.plans.map((p) => (p.id === planId ? updatedPlan! : p)),
        logs: nextLogs,
      };
    });

    if (updatedPlan) {
      runCloudWrite(upsertPlanRow(updatedPlan), 'requestPlanEdits');
    }
    if (createdLog) {
      runCloudWrite(insertHandoffLogRow(createdLog), 'requestPlanEditsLog');
    }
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
    const token = `${slug || 'client'}-${crypto.randomUUID().slice(0, 6)}`;
    const resolvedPin = pinCode !== undefined ? pinCode : generateReviewPin();
    const link: ReviewLink = {
      id: crypto.randomUUID(),
      token,
      clientId,
      planId,
      pinCode: resolvedPin || undefined,
      active: true,
      createdByName: currentUser?.fullName || 'Faith & Hope Team',
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      reviewLinks: [link, ...prev.reviewLinks],
    }));
    runCloudWrite(upsertReviewLinkRow(link), 'createReviewLink');
    return link;
  };

  const regenerateReviewLinkPin: BatonContextValue['regenerateReviewLinkPin'] = (linkId) => {
    const existing = state.reviewLinks.find((rl) => rl.id === linkId);
    if (!existing) return null;
    const nextPin = generateReviewPin();
    const updated: ReviewLink = { ...existing, pinCode: nextPin };
    setState((prev) => ({
      ...prev,
      reviewLinks: prev.reviewLinks.map((rl) => (rl.id === linkId ? updated : rl)),
    }));
    runCloudWrite(updateReviewLinkRow(linkId, { pinCode: nextPin }), 'regenerateReviewLinkPin');
    showToast(`Generated new review PIN: ${nextPin}`, 'info');
    return updated;
  };

  // ---------------- CONTENT PIPELINE (STEPS 4-7) ----------------
  const createAdHocPiece: BatonContextValue['createAdHocPiece'] = (input) => {
    const actor = makeActor();
    const nowIso = new Date().toISOString();
    const role = FORMAT_META[input.format].role;
    const assigneeId =
      input.assigneeId || getDefaultAssigneeForRole(state.profiles, role, input.clientId);

    const piece: ContentPiece = {
      id: crypto.randomUUID(),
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

    let createdLog: HandoffLog | null = null;
    setState((prev) => {
      const { nextLogs, createdLog: logEntry } = appendLog(prev.logs, {
        clientId: input.clientId,
        pieceId: piece.id,
        action: 'Content Piece Created',
        toStage: 'produce',
        toRole: role,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        note: `Created "${piece.title}" (${piece.platform}) assigned to ${getRoleLabel(role)}.`,
      });
      createdLog = logEntry;
      return {
        ...prev,
        pieces: [piece, ...prev.pieces],
        logs: nextLogs,
      };
    });

    runCloudWrite(upsertPieceRow(piece), 'createAdHocPiece');
    if (createdLog) {
      runCloudWrite(insertHandoffLogRow(createdLog), 'createAdHocPieceLog');
    }
    showToast(`Added "${piece.title}" to Content pipeline`);
    return piece;
  };

  const updatePieceMeta: BatonContextValue['updatePieceMeta'] = (pieceId, patch) => {
    let updatedPiece: ContentPiece | null = null;
    setState((prev) => ({
      ...prev,
      pieces: prev.pieces.map((p) => {
        if (p.id === pieceId) {
          updatedPiece = { ...p, ...patch };
          return updatedPiece;
        }
        return p;
      }),
    }));
    if (updatedPiece) {
      runCloudWrite(upsertPieceRow(updatedPiece), 'updatePieceMeta');
    }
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
    let updatedPiece: ContentPiece | null = null;
    let createdVersionId = crypto.randomUUID();
    let createdLog: HandoffLog | null = null;
    let versionObj: ContentPiece['versions'][number] | null = null;

    setState((prev) => {
      const piece = prev.pieces.find((p) => p.id === pieceId);
      if (!piece) return prev;

      const nextVersionNum =
        piece.versions.reduce((max, v) => Math.max(max, v.versionNumber), 0) + 1;
      const newVersion = {
        id: createdVersionId,
        pieceId,
        versionNumber: nextVersionNum,
        notes: notes || `Uploaded version ${nextVersionNum}`,
        uploadedById: actor.id,
        uploadedByName: actor.name,
        files,
        createdAt: nowIso,
      };
      versionObj = newVersion;

      const elapsed = computeElapsedHours(piece.stageEnteredAt, nowDate, prev.agencySettings);
      const nextStage = submitForReview ? 'creative_review' : piece.stage;
      const nextRole: RoleId = submitForReview ? 'head_of_creative' : piece.holderRole;
      const nextAssignee = submitForReview
        ? getDefaultAssigneeForRole(prev.profiles, 'head_of_creative', piece.clientId)
        : piece.assigneeId;

      updatedPiece = {
        ...piece,
        versions: [...piece.versions, newVersion],
        stage: nextStage,
        holderRole: nextRole,
        assigneeId: nextAssignee,
        stageEnteredAt: submitForReview ? nowIso : piece.stageEnteredAt,
      };

      const { nextLogs, createdLog: logEntry } = appendLog(prev.logs, {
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
      });
      createdLog = logEntry;

      return {
        ...prev,
        pieces: prev.pieces.map((p) => (p.id === pieceId ? updatedPiece! : p)),
        logs: nextLogs,
      };
    });

    if (versionObj) {
      runCloudWrite(insertPieceVersionRow(versionObj), 'insertPieceVersion');
    }
    if (updatedPiece) {
      runCloudWrite(upsertPieceRow(updatedPiece), 'uploadPieceSubmit');
    }
    if (createdLog) {
      runCloudWrite(insertHandoffLogRow(createdLog), 'uploadPieceLog');
    }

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
    let updatedPiece: ContentPiece | null = null;
    let createdLog: HandoffLog | null = null;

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

      updatedPiece = {
        ...piece,
        stage: nextStage,
        holderRole: nextRole,
        assigneeId: nextAssignee,
        stageEnteredAt: nowIso,
        lockedPostingPack,
      };

      const { nextLogs, createdLog: logEntry } = appendLog(prev.logs, {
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
        note: note || `Approved and passed baton to ${getRoleLabel(nextRole)}.`,
      });
      createdLog = logEntry;

      return {
        ...prev,
        pieces: prev.pieces.map((p) => (p.id === pieceId ? updatedPiece! : p)),
        logs: nextLogs,
      };
    });

    if (updatedPiece) {
      runCloudWrite(upsertPieceRow(updatedPiece), 'approvePieceStage');
    }
    if (createdLog) {
      runCloudWrite(insertHandoffLogRow(createdLog), 'approvePieceStageLog');
    }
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
    let updatedPiece: ContentPiece | null = null;
    let createdLog: HandoffLog | null = null;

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

      updatedPiece = {
        ...piece,
        stage: 'produce',
        holderRole: creativeRole,
        assigneeId: creativeAssignee,
        stageEnteredAt: nowIso,
        revisionCount: piece.revisionCount + 1,
        lockedPostingPack: undefined,
      };

      const { nextLogs, createdLog: logEntry } = appendLog(prev.logs, {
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
      });
      createdLog = logEntry;

      return {
        ...prev,
        pieces: prev.pieces.map((p) => (p.id === pieceId ? updatedPiece! : p)),
        logs: nextLogs,
      };
    });

    if (updatedPiece) {
      runCloudWrite(upsertPieceRow(updatedPiece), 'requestPieceRevision');
    }
    if (createdLog) {
      runCloudWrite(insertHandoffLogRow(createdLog), 'requestPieceRevisionLog');
    }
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
    let updatedPiece: ContentPiece | null = null;
    let createdLog: HandoffLog | null = null;

    setState((prev) => {
      const piece = prev.pieces.find((p) => p.id === pieceId);
      if (!piece) return prev;
      const elapsed = computeElapsedHours(piece.stageEnteredAt, nowDate, prev.agencySettings);
      const postedDateOnly = postedAtIso.slice(0, 10);
      const onSchedule = postedDateOnly <= piece.scheduledPostDate;

      updatedPiece = {
        ...piece,
        stage: 'posted',
        holderRole: 'publisher',
        livePostLink: trimmed,
        postedAt: postedAtIso,
        postedOnSchedule: onSchedule,
      };

      const { nextLogs, createdLog: logEntry } = appendLog(prev.logs, {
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
      });
      createdLog = logEntry;

      return {
        ...prev,
        pieces: prev.pieces.map((p) => (p.id === pieceId ? updatedPiece! : p)),
        logs: nextLogs,
      };
    });

    if (updatedPiece) {
      runCloudWrite(upsertPieceRow(updatedPiece), 'markPieceAsPosted');
    }
    if (createdLog) {
      runCloudWrite(insertHandoffLogRow(createdLog), 'markPieceAsPostedLog');
    }

    showToast('Post marked live! Recorded in BATON and ready for month-end reporting.');
    return { ok: true };
  };

  const recordBoostMetrics: BatonContextValue['recordBoostMetrics'] = (pieceId, metrics) => {
    const actor = makeActor();
    let updatedPiece: ContentPiece | null = null;
    let createdLog: HandoffLog | null = null;

    setState((prev) => {
      const piece = prev.pieces.find((p) => p.id === pieceId);
      if (!piece) return prev;
      updatedPiece = { ...piece, ...metrics };
      const { nextLogs, createdLog: logEntry } = appendLog(prev.logs, {
        clientId: piece.clientId,
        pieceId: piece.id,
        action: 'Boost Results Updated',
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        note: `Logged spend ${metrics.boostSpend.toLocaleString()}, reach ${metrics.boostReach.toLocaleString()}, clicks ${metrics.boostClicks.toLocaleString()}.`,
      });
      createdLog = logEntry;
      return {
        ...prev,
        pieces: prev.pieces.map((p) => (p.id === pieceId ? updatedPiece! : p)),
        logs: nextLogs,
      };
    });

    if (updatedPiece) {
      runCloudWrite(upsertPieceRow(updatedPiece), 'recordBoostMetrics');
    }
    if (createdLog) {
      runCloudWrite(insertHandoffLogRow(createdLog), 'recordBoostMetricsLog');
    }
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
      id: crypto.randomUUID(),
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
      id: crypto.randomUUID(),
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

    let createdLog: HandoffLog | null = null;
    setState((prev) => {
      const { nextLogs, createdLog: logEntry } = appendLog(prev.logs, {
        clientId: inv.clientId,
        action: `Payment Recorded & Receipt ${receipt.receiptNumber} Auto-Issued`,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        note: `Recorded ${inv.currency} ${input.amount.toLocaleString()} against ${inv.invoiceNumber}. Auto-issued ${receipt.receiptNumber}.`,
      });
      createdLog = logEntry;
      return {
        ...prev,
        invoices: prev.invoices.map((item) =>
          item.id === inv.id
            ? { ...item, amountPaid: newPaidTotal, status: nextStatus }
            : item
        ),
        payments: [payment, ...prev.payments],
        receipts: [receipt, ...prev.receipts],
        logs: nextLogs,
      };
    });

    if (createdLog) {
      runCloudWrite(
        persistInvoicePayment({
          invoiceId: inv.id,
          amountPaid: newPaidTotal,
          status: nextStatus,
          payment,
          receipt,
          log: createdLog,
        }),
        'recordInvoicePayment'
      );
    }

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
      id: existing?.id || crypto.randomUUID(),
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

    let createdLog: HandoffLog | null = null;
    setState((prev) => {
      const { nextLogs, createdLog: logEntry } = appendLog(prev.logs, {
        clientId: input.clientId,
        action: 'Month-End Campaign Report Compiled',
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        note: `Compiled ${report.title} (${report.postedCount}/${report.plannedCount} posted).`,
      });
      createdLog = logEntry;
      return {
        ...prev,
        reports: existing
          ? prev.reports.map((r) => (r.id === existing.id ? report : r))
          : [report, ...prev.reports],
        logs: nextLogs,
      };
    });

    runCloudWrite(upsertCampaignReportRow(report), 'generateCampaignReport');
    if (createdLog) {
      runCloudWrite(insertHandoffLogRow(createdLog), 'generateCampaignReportLog');
    }

    showToast('Campaign report compiled from live BATON records!');
    return report;
  };

  const publishCampaignReport: BatonContextValue['publishCampaignReport'] = (reportId) => {
    const actor = makeActor();
    const nowIso = new Date().toISOString();
    let updatedReport: CampaignReport | null = null;
    let createdLog: HandoffLog | null = null;

    setState((prev) => {
      const target = prev.reports.find((r) => r.id === reportId);
      if (!target) return prev;
      updatedReport = { ...target, publishedToClient: true, publishedAt: nowIso };
      const { nextLogs, createdLog: logEntry } = appendLog(prev.logs, {
        clientId: target.clientId,
        action: 'Campaign Report Published to Client Portal',
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        note: `Published "${target.title}" to Client Portal.`,
      });
      createdLog = logEntry;
      return {
        ...prev,
        reports: prev.reports.map((r) => (r.id === reportId ? updatedReport! : r)),
        logs: nextLogs,
      };
    });

    if (updatedReport) {
      runCloudWrite(upsertCampaignReportRow(updatedReport), 'publishCampaignReport');
    }
    if (createdLog) {
      runCloudWrite(insertHandoffLogRow(createdLog), 'publishCampaignReportLog');
    }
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
      id: crypto.randomUUID(),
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

    runCloudWrite(insertReminderLogRow(log), 'sendReminder');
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
    const resolvedRoles: RoleId[] = roles.length > 0 ? roles : ['planner_writer'];
    let createdLog: HandoffLog | null = null;

    setState((prev) => {
      const target = prev.profiles.find((p) => p.id === userId);
      if (!target) return prev;
      const { nextLogs, createdLog: logEntry } = appendLog(prev.logs, {
        action: 'Team Member Approved',
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        note: `Approved ${target.fullName} with role(s): ${resolvedRoles.map((r) => getRoleLabel(r)).join(', ')}.`,
      });
      createdLog = logEntry;
      return {
        ...prev,
        profiles: prev.profiles.map((p) =>
          p.id === userId
            ? {
                ...p,
                approvalStatus: 'approved',
                roles: resolvedRoles,
                assignedClientIds,
              }
            : p
        ),
        logs: nextLogs,
      };
    });

    runCloudWrite(
      updateProfileRow(userId, {
        approvalStatus: 'approved',
        roles: resolvedRoles,
        assignedClientIds,
      }),
      'approveTeamUser'
    );
    if (createdLog) {
      runCloudWrite(insertHandoffLogRow(createdLog), 'approveTeamUserLog');
    }
    showToast('Team member approved & roles assigned!');
  };

  const rejectTeamUser: BatonContextValue['rejectTeamUser'] = (userId) => {
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === userId ? { ...p, approvalStatus: 'rejected' } : p
      ),
    }));
    runCloudWrite(updateProfileRow(userId, { approvalStatus: 'rejected' }), 'rejectTeamUser');
    showToast('User access declined', 'info');
  };

  const updateTeamUser: BatonContextValue['updateTeamUser'] = (userId, patch) => {
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => (p.id === userId ? { ...p, ...patch } : p)),
    }));
    runCloudWrite(updateProfileRow(userId, patch), 'updateTeamUser');
    showToast('Team member permissions updated');
  };

  const inviteTeamUser: BatonContextValue['inviteTeamUser'] = (input) => {
    const parts = input.fullName.trim().split(/\s+/);
    const initials = parts
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('');
    const user: UserProfile = {
      id: crypto.randomUUID(),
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
    setState((prev) => {
      const { nextLogs } = appendLog(prev.logs, {
        action: 'Team Member Added',
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        note: `Added ${user.fullName} (${user.email}).`,
      });
      return {
        ...prev,
        profiles: [...prev.profiles, user],
        logs: nextLogs,
      };
    });
    showToast(`Added ${user.fullName} to BATON`);
    return user;
  };

  const updateAgencySettings: BatonContextValue['updateAgencySettings'] = (patch) => {
    const actor = makeActor();
    let updatedSettings: AgencySettings | null = null;
    let createdLog: HandoffLog | null = null;

    setState((prev) => {
      updatedSettings = {
        ...prev.agencySettings,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      const { nextLogs, createdLog: logEntry } = appendLog(prev.logs, {
        action: 'Agency Setup Updated',
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        note: 'Updated SLA limits, billing defaults, or agency configuration.',
      });
      createdLog = logEntry;
      return {
        ...prev,
        agencySettings: updatedSettings,
        logs: nextLogs,
      };
    });

    if (updatedSettings) {
      runCloudWrite(upsertAgencySettingsRow(updatedSettings), 'updateAgencySettings');
    }
    if (createdLog) {
      runCloudWrite(insertHandoffLogRow(createdLog), 'updateAgencySettingsLog');
    }
    showToast('Agency setup saved');
  };

  const resetDemoWorkspace = () => {
    if (isSupabaseConfigured) return;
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
    authLoading,
    syncing,
    supabaseStatus,
    toast,
    clearToast,
    showToast,
    refreshFromCloud,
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
    regenerateReviewLinkPin,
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
