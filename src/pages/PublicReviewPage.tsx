import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, Lock, MessageSquareWarning } from 'lucide-react';
import { BatonLogo, FaithAndHopeBadge } from '../components/BrandLogos';
import { FilePreviewThumbnail } from '../components/PostingPackCard';
import { useBaton } from '../context/BatonContext';
import { formatShortDate } from '../lib/formatters';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  fetchPublicReviewMeta,
  fetchPublicReviewPayload,
  PublicReviewActionType,
  PublicReviewClientSummary,
  PublicReviewMeta,
  submitPublicReviewAction,
} from '../services/supabaseRepository';
import { ContentPiece, ContentPlan } from '../types/baton';

export const PublicReviewPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const {
    state,
    greenlightPlan,
    requestPlanEdits,
    approvePieceStage,
    requestPieceRevision,
    showToast,
  } = useBaton();

  // Offline/demo lookup
  const localReviewLink = !isSupabaseConfigured
    ? state.reviewLinks.find((rl) => rl.token === token && rl.active)
    : undefined;

  // Cloud review state (when Supabase is configured)
  const [cloudLoading, setCloudLoading] = useState<boolean>(isSupabaseConfigured);
  const [cloudMeta, setCloudMeta] = useState<PublicReviewMeta | null>(null);
  const [cloudClient, setCloudClient] = useState<PublicReviewClientSummary | null>(null);
  const [cloudPlan, setCloudPlan] = useState<ContentPlan | null>(null);
  const [cloudPieces, setCloudPieces] = useState<ContentPiece[]>([]);
  const [actionBusy, setActionBusy] = useState<boolean>(false);

  const [pinInput, setPinInput] = useState('');
  const [unlocked, setUnlocked] = useState(() =>
    isSupabaseConfigured ? false : !localReviewLink?.pinCode
  );
  const [pinError, setPinError] = useState(false);
  const [reviewerName, setReviewerName] = useState('');
  const [planNote, setPlanNote] = useState('');
  const [pieceNotes, setPieceNotes] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isSupabaseConfigured || !token) {
      setCloudLoading(false);
      return;
    }

    let cancelled = false;
    setCloudLoading(true);

    fetchPublicReviewMeta(token)
      .then(async (meta) => {
        if (cancelled) return;
        setCloudMeta(meta);
        if (meta.valid && !meta.requiresPin) {
          const payload = await fetchPublicReviewPayload(token, '');
          if (cancelled) return;
          if (payload.ok && payload.client) {
            setCloudClient(payload.client);
            setCloudPlan(payload.plan || null);
            setCloudPieces(payload.pieces || []);
            setUnlocked(true);
          }
        }
      })
      .finally(() => {
        if (!cancelled) setCloudLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  if (isSupabaseConfigured && cloudLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-3 shadow-sm">
          <BatonLogo />
          <div className="text-sm font-semibold text-slate-700">
            Loading your Faith &amp; Hope review portal...
          </div>
        </div>
      </div>
    );
  }

  const isLinkValid = isSupabaseConfigured ? Boolean(cloudMeta?.valid) : Boolean(localReviewLink);

  if (!isLinkValid) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-3">
          <BatonLogo />
          <h1 className="text-lg font-bold text-slate-900">Review Link Expired or Invalid</h1>
          <p className="text-xs text-slate-500">
            Please ask your Faith &amp; Hope Account Manager for an updated BATON review link.
          </p>
        </div>
      </div>
    );
  }

  const localClient = !isSupabaseConfigured && localReviewLink
    ? state.clients.find((c) => c.id === localReviewLink.clientId)
    : undefined;
  const clientSummary: PublicReviewClientSummary | undefined = isSupabaseConfigured
    ? cloudClient || {
        id: '',
        name: cloudMeta?.clientName || 'Client',
        primaryContactName: '',
      }
    : localClient
    ? {
        id: localClient.id,
        name: localClient.name,
        primaryContactName: localClient.primaryContactName,
      }
    : undefined;

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(false);

    if (!isSupabaseConfigured) {
      if (pinInput.trim() === (localReviewLink?.pinCode || '')) {
        setUnlocked(true);
      } else {
        setPinError(true);
      }
      return;
    }

    if (!token) return;
    setActionBusy(true);
    try {
      const payload = await fetchPublicReviewPayload(token, pinInput.trim());
      if (!payload.ok || !payload.client) {
        setPinError(true);
        return;
      }
      setCloudClient(payload.client);
      setCloudPlan(payload.plan || null);
      setCloudPieces(payload.pieces || []);
      setUnlocked(true);
    } finally {
      setActionBusy(false);
    }
  };

  if (!unlocked) {
    return (
      <div className="min-h-screen bg-[#0B3B70] flex items-center justify-center p-4">
        <form
          onSubmit={handleUnlock}
          className="max-w-sm w-full rounded-2xl bg-white p-7 space-y-4 shadow-2xl"
        >
          <BatonLogo />
          <div>
            <h1 className="text-base font-bold text-slate-900">
              {clientSummary?.name || cloudMeta?.clientName} — Client Review Portal
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Enter the 4-digit review PIN shared by your Faith &amp; Hope Account Manager.
            </p>
          </div>
          <input
            type="password"
            inputMode="numeric"
            required
            placeholder="Enter 4-digit PIN"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
          />
          {pinError && (
            <div className="text-xs font-semibold text-[#D9232E]">
              Incorrect PIN. Please check the PIN shared by your Account Manager.
            </div>
          )}
          <button
            type="submit"
            disabled={actionBusy}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0B3B70] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50"
          >
            <Lock className="w-3.5 h-3.5" />
            {actionBusy ? 'Verifying...' : 'Unlock Review'}
          </button>
        </form>
      </div>
    );
  }

  const plan = isSupabaseConfigured
    ? cloudPlan
    : localReviewLink?.planId
    ? state.plans.find((p) => p.id === localReviewLink.planId) || null
    : null;

  const piecesAwaitingClient = isSupabaseConfigured
    ? cloudPieces
    : state.pieces.filter(
        (p) => p.clientId === localReviewLink?.clientId && p.stage === 'client_approval'
      );

  const displayName =
    reviewerName.trim() || clientSummary?.primaryContactName || 'Client Reviewer';

  const runCloudAction = async (
    action: PublicReviewActionType,
    targetId: string,
    note: string,
    successMessage: string
  ) => {
    if (!token) return;
    setActionBusy(true);
    try {
      const res = await submitPublicReviewAction({
        token,
        pin: pinInput.trim(),
        action,
        targetId,
        reviewerName: displayName,
        note,
      });
      if (!res.ok) {
        showToast('Could not submit your decision. Please try again.', 'error');
        return;
      }
      if (res.client) setCloudClient(res.client);
      setCloudPlan(res.plan || null);
      setCloudPieces(res.pieces || []);
      showToast(successMessage);
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <header className="bg-[#0B3B70] text-white px-6 py-4">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <BatonLogo variant="light" />
            <div>
              <div className="text-[11px] uppercase tracking-wider text-blue-200">
                External Client Review
              </div>
              <div className="text-sm font-bold">{clientSummary?.name}</div>
            </div>
          </div>
          <input
            type="text"
            placeholder={
              clientSummary?.primaryContactName
                ? `Your name (${clientSummary.primaryContactName})`
                : 'Your name'
            }
            value={reviewerName}
            onChange={(e) => setReviewerName(e.target.value)}
            className="rounded-lg bg-white/10 border border-white/25 px-3 py-1.5 text-xs text-white placeholder:text-blue-200"
          />
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-6 space-y-6">
        {plan && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div>
              <span className="rounded-full bg-[#E8F0FA] px-2.5 py-0.5 text-[11px] font-bold text-[#0B3B70]">
                Monthly Plan · {plan.stage.replace('_', ' ')}
              </span>
              <h1 className="text-lg font-bold text-slate-900 mt-1.5">{plan.title}</h1>
              {plan.strategySummary && (
                <p className="text-xs text-slate-600 mt-1">{plan.strategySummary}</p>
              )}
            </div>

            {plan.items.length > 0 && (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                {plan.items.map((item) => (
                  <div key={item.id} className="p-3.5 text-xs space-y-1">
                    <div className="font-bold text-slate-900">
                      {item.title} ·{' '}
                      <span className="font-normal text-slate-500">
                        {item.platform} · Target {formatShortDate(item.scheduledPostDate)}
                      </span>
                    </div>
                    {item.caption && <p className="text-slate-600">{item.caption}</p>}
                    {item.hashtags && (
                      <p className="text-[#0B3B70] font-medium">{item.hashtags}</p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {plan.stage === 'greenlit' ? (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-xs font-bold text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                This monthly plan is Greenlit! Creative production is underway.
              </div>
            ) : (
              <div className="space-y-3 pt-2">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => {
                      if (isSupabaseConfigured) {
                        runCloudAction(
                          'greenlight_plan',
                          plan.id,
                          '',
                          'Monthly plan Greenlit! Thank you.'
                        );
                      } else {
                        greenlightPlan(plan.id, { name: displayName, role: 'client' });
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Greenlight Monthly Plan
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => {
                      const note = planNote.trim() || 'Requested edits via review link';
                      if (isSupabaseConfigured) {
                        runCloudAction(
                          'request_plan_edits',
                          plan.id,
                          note,
                          'Plan edit notes sent back to Faith & Hope.'
                        );
                      } else {
                        requestPlanEdits(plan.id, note, { name: displayName, role: 'client' });
                      }
                      setPlanNote('');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3.5 py-2 text-xs font-semibold text-[#D9232E] hover:bg-red-50 disabled:opacity-50"
                  >
                    <MessageSquareWarning className="w-4 h-4" />
                    Request Edits
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="Optional plan feedback or edit note..."
                  value={planNote}
                  onChange={(e) => setPlanNote(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
            )}
          </div>
        )}

        {/* Creative Pieces awaiting Client Approval */}
        <div className="space-y-3">
          <h2 className="text-sm font-bold text-slate-900">
            Final Posts Awaiting Your Approval ({piecesAwaitingClient.length})
          </h2>

          {piecesAwaitingClient.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
              All caught up! There are no final posts waiting for your approval right now.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {piecesAwaitingClient.map((piece) => {
                const latest = [...piece.versions].sort(
                  (a, b) => b.versionNumber - a.versionNumber
                )[0];
                const pieceNote = pieceNotes[piece.id] || '';
                return (
                  <div
                    key={piece.id}
                    className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm flex flex-col"
                  >
                    <div className="p-4 border-b border-slate-100">
                      <div className="font-bold text-sm text-slate-900">{piece.title}</div>
                      <div className="text-[11px] text-slate-500">
                        {piece.platform} · Target post {formatShortDate(piece.scheduledPostDate)}
                      </div>
                    </div>
                    {latest?.files[0] && (
                      <div className="bg-slate-900 p-4">
                        <FilePreviewThumbnail
                          fileRef={latest.files[0]}
                          className="max-h-60 w-auto object-contain"
                        />
                      </div>
                    )}
                    <div className="p-4 text-xs space-y-3 flex-1 flex flex-col justify-between">
                      <div className="space-y-1.5">
                        {piece.caption && (
                          <p className="text-slate-700 whitespace-pre-wrap">{piece.caption}</p>
                        )}
                        {piece.hashtags && (
                          <p className="text-[#0B3B70] font-medium">{piece.hashtags}</p>
                        )}
                      </div>

                      <div className="space-y-2.5 pt-2 border-t border-slate-100">
                        <input
                          type="text"
                          placeholder="Revision note (required if requesting changes)..."
                          value={pieceNote}
                          onChange={(e) =>
                            setPieceNotes((prev) => ({ ...prev, [piece.id]: e.target.value }))
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => {
                              if (isSupabaseConfigured) {
                                runCloudAction(
                                  'approve_piece',
                                  piece.id,
                                  'Approved via shared client review link',
                                  `Approved "${piece.title}"! Posting pack locked.`
                                );
                              } else {
                                approvePieceStage(
                                  piece.id,
                                  'Approved via shared client review link',
                                  {
                                    name: displayName,
                                    role: 'client',
                                  }
                                );
                              }
                            }}
                            className="rounded-lg bg-emerald-600 px-3.5 py-2 font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            Approve for Posting
                          </button>
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => {
                              const note = pieceNote.trim();
                              if (!note) {
                                showToast(
                                  'Please enter what needs changing before requesting a revision.',
                                  'error'
                                );
                                return;
                              }
                              if (isSupabaseConfigured) {
                                runCloudAction(
                                  'request_piece_revision',
                                  piece.id,
                                  note,
                                  `Revision note sent to Faith & Hope for "${piece.title}".`
                                );
                              } else {
                                requestPieceRevision(piece.id, note, {
                                  name: displayName,
                                  role: 'client',
                                });
                              }
                            }}
                            className="rounded-lg border border-red-200 px-3 py-2 font-semibold text-[#D9232E] hover:bg-red-50 disabled:opacity-50"
                          >
                            Request Revision
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      <footer className="max-w-5xl mx-auto px-6 py-8 flex items-center justify-between text-xs text-slate-400">
        <FaithAndHopeBadge size="sm" />
        <span>Faith &amp; Hope · BATON Client Portal</span>
      </footer>
    </div>
  );
};
