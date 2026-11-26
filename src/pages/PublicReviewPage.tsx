import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, Lock, MessageSquareWarning } from 'lucide-react';
import { BatonLogo, FaithAndHopeBadge } from '../components/BrandLogos';
import { FilePreviewThumbnail } from '../components/PostingPackCard';
import { useBaton } from '../context/BatonContext';
import { formatCurrency, formatShortDate } from '../lib/formatters';
import { buildInvoiceFromPlan } from '../services/batonStore';

export const PublicReviewPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const {
    state,
    greenlightPlan,
    requestPlanEdits,
    approvePieceStage,
    requestPieceRevision,
  } = useBaton();

  const reviewLink = state.reviewLinks.find((rl) => rl.token === token && rl.active);
  const [pinInput, setPinInput] = useState('');
  const [unlocked, setUnlocked] = useState(!reviewLink?.pinCode);
  const [pinError, setPinError] = useState(false);
  const [reviewerName, setReviewerName] = useState('');
  const [feedbackNote, setFeedbackNote] = useState('');

  if (!reviewLink) {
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

  const client = state.clients.find((c) => c.id === reviewLink.clientId);
  const plan = reviewLink.planId
    ? state.plans.find((p) => p.id === reviewLink.planId)
    : undefined;
  const piecesAwaitingClient = state.pieces.filter(
    (p) => p.clientId === reviewLink.clientId && p.stage === 'client_approval'
  );

  if (!unlocked) {
    return (
      <div className="min-h-screen bg-[#0B3B70] flex items-center justify-center p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (pinInput.trim() === reviewLink.pinCode) {
              setUnlocked(true);
              setPinError(false);
            } else {
              setPinError(true);
            }
          }}
          className="max-w-sm w-full rounded-2xl bg-white p-7 space-y-4 shadow-2xl"
        >
          <BatonLogo />
          <div>
            <h1 className="text-base font-bold text-slate-900">
              {client?.name} — Client Review Portal
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Enter your 4-digit review PIN (default: <code>2026</code>).
            </p>
          </div>
          <input
            type="password"
            placeholder="Enter PIN"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
          />
          {pinError && (
            <div className="text-xs font-semibold text-[#D9232E]">Incorrect PIN.</div>
          )}
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0B3B70] px-4 py-2.5 text-xs font-bold text-white"
          >
            <Lock className="w-3.5 h-3.5" />
            Unlock Review
          </button>
        </form>
      </div>
    );
  }

  const displayName = reviewerName.trim() || client?.primaryContactName || 'Client Reviewer';
  const previewInv =
    plan && client
      ? buildInvoiceFromPlan(plan, client, state.agencySettings, state.invoices.length, new Date())
      : null;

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
              <div className="text-sm font-bold">{client?.name}</div>
            </div>
          </div>
          <input
            type="text"
            placeholder={`Your name (${client?.primaryContactName})`}
            value={reviewerName}
            onChange={(e) => setReviewerName(e.target.value)}
            className="rounded-lg bg-white/10 border border-white/25 px-3 py-1.5 text-xs text-white placeholder:text-blue-200"
          />
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-6 space-y-6">
        {plan && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <span className="rounded-full bg-[#E8F0FA] px-2.5 py-0.5 text-[11px] font-bold text-[#0B3B70]">
                  Monthly Plan · {plan.stage.replace('_', ' ')}
                </span>
                <h1 className="text-lg font-bold text-slate-900 mt-1.5">{plan.title}</h1>
                <p className="text-xs text-slate-600 mt-1">{plan.strategySummary}</p>
              </div>
              {previewInv && plan.stage !== 'greenlit' && (
                <div className="text-right text-xs">
                  <div className="text-slate-500">Invoice at Greenlight</div>
                  <div className="text-lg font-extrabold text-[#0B3B70]">
                    {formatCurrency(previewInv.totalAmount, previewInv.currency)}
                  </div>
                </div>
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
                    <p className="text-slate-600">{item.caption}</p>
                    <p className="text-[#0B3B70] font-medium">{item.hashtags}</p>
                  </div>
                ))}
              </div>
            )}

            {plan.stage === 'greenlit' ? (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-xs font-bold text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                This monthly plan is Greenlit! Production &amp; invoicing are underway.
              </div>
            ) : (
              <div className="space-y-3 pt-2">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      greenlightPlan(plan.id, { name: displayName, role: 'client' })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Greenlight Monthly Plan
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      requestPlanEdits(plan.id, feedbackNote || 'Requested edits via review link', {
                        name: displayName,
                        role: 'client',
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3.5 py-2 text-xs font-semibold text-[#D9232E]"
                  >
                    <MessageSquareWarning className="w-4 h-4" />
                    Request Edits
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="Optional comment or edit note..."
                  value={feedbackNote}
                  onChange={(e) => setFeedbackNote(e.target.value)}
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {piecesAwaitingClient.map((piece) => {
              const latest = [...piece.versions].sort(
                (a, b) => b.versionNumber - a.versionNumber
              )[0];
              return (
                <div
                  key={piece.id}
                  className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm"
                >
                  <div className="p-4 border-b border-slate-100">
                    <div className="font-bold text-sm text-slate-900">{piece.title}</div>
                    <div className="text-[11px] text-slate-500">
                      {piece.platform} · Post {formatShortDate(piece.scheduledPostDate)}
                    </div>
                  </div>
                  {latest?.files[0] && (
                    <div className="bg-slate-900 p-4">
                      <FilePreviewThumbnail
                        fileRef={latest.files[0]}
                        className="max-h-52 w-auto object-contain"
                      />
                    </div>
                  )}
                  <div className="p-4 text-xs space-y-3">
                    <p className="text-slate-700">{piece.caption}</p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          approvePieceStage(piece.id, 'Approved via shared client review link', {
                            name: displayName,
                            role: 'client',
                          })
                        }
                        className="rounded-lg bg-emerald-600 px-3.5 py-2 font-bold text-white"
                      >
                        Approve for Posting
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          requestPieceRevision(
                            piece.id,
                            feedbackNote || 'Revision requested via shareable review link',
                            { name: displayName, role: 'client' }
                          )
                        }
                        className="rounded-lg border border-red-200 px-3 py-2 font-semibold text-[#D9232E]"
                      >
                        Request Revision
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </main>

      <footer className="max-w-5xl mx-auto px-6 py-8 flex items-center justify-between text-xs text-slate-400">
        <FaithAndHopeBadge size="sm" />
        <span>Faith &amp; Hope · BATON Client Portal</span>
      </footer>
    </div>
  );
};
