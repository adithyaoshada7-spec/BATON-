import React, { useState } from 'react';
import {
  BarChart3,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FileText,
  LogOut,
  MessageSquareWarning,
  Printer,
  Receipt as ReceiptIcon,
  ShieldCheck,
} from 'lucide-react';
import { useBaton } from '../context/BatonContext';
import { formatCurrency, formatDateTime, formatShortDate, getMonthLabel } from '../lib/formatters';
import { buildInvoiceFromPlan } from '../services/batonStore';
import { ContentPiece, ContentPlan, getRoleLabel, RoleId } from '../types/baton';
import { BatonLogo, FaithAndHopeBadge } from './BrandLogos';
import { FilePreviewThumbnail } from './PostingPackCard';
import { PrintableDocPayload, PrintableDocumentModal } from './PrintableDocument';

export const ClientPortalLayout: React.FC = () => {
  const {
    state,
    currentUser,
    activeRole,
    switchActiveRole,
    signOut,
    greenlightPlan,
    requestPlanEdits,
    approvePieceStage,
    requestPieceRevision,
  } = useBaton();

  const accessibleClients = state.clients.filter((c) =>
    currentUser?.assignedClientIds.includes(c.id)
  );
  const [selectedClientId, setSelectedClientId] = useState(
    accessibleClients[0]?.id || state.clients[0]?.id || ''
  );
  const [tab, setTab] = useState<'approvals' | 'plans' | 'live' | 'billing' | 'reports'>(
    'approvals'
  );
  const [revisionPieceId, setRevisionPieceId] = useState<string | null>(null);
  const [revisionFeedback, setRevisionFeedback] = useState('');
  const [planRevisionId, setPlanRevisionId] = useState<string | null>(null);
  const [planRevisionNote, setPlanRevisionNote] = useState('');
  const [printDoc, setPrintDoc] = useState<PrintableDocPayload | null>(null);

  const client =
    accessibleClients.find((c) => c.id === selectedClientId) || accessibleClients[0];

  if (!client) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md rounded-2xl bg-white p-8 border border-slate-200 text-center space-y-4">
          <BatonLogo />
          <h1 className="text-lg font-bold text-slate-900">No Client Workspace Assigned</h1>
          <p className="text-xs text-slate-500">
            Ask your Faith &amp; Hope Account Manager to assign your brand under Team &amp; access.
          </p>
          <button
            type="button"
            onClick={signOut}
            className="rounded-lg bg-[#0B3B70] px-4 py-2 text-xs font-semibold text-white"
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }

  const awaitingPieceApprovals = state.pieces.filter(
    (p) => p.clientId === client.id && p.stage === 'client_approval'
  );
  const awaitingGreenlightPlans = state.plans.filter(
    (p) => p.clientId === client.id && p.stage === 'client_greenlight'
  );
  const allClientPlans = state.plans.filter((p) => p.clientId === client.id);
  const postedPieces = state.pieces.filter(
    (p) => p.clientId === client.id && p.stage === 'posted'
  );
  const clientInvoices = state.invoices.filter((i) => i.clientId === client.id);
  const clientReceipts = state.receipts.filter((r) => r.clientId === client.id);
  const publishedReports = state.reports.filter(
    (r) => r.clientId === client.id && r.publishedToClient
  );

  const hasAgencyRoles = (currentUser?.roles || []).some((r) => r !== 'client');

  const handleGreenlight = (plan: ContentPlan) => {
    greenlightPlan(plan.id, {
      name: currentUser?.fullName || client.primaryContactName,
      role: 'client',
    });
  };

  const handleApprovePiece = (piece: ContentPiece) => {
    approvePieceStage(piece.id, 'Approved by client in BATON Client Portal.', {
      name: currentUser?.fullName || client.primaryContactName,
      role: 'client',
    });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      {/* Client Portal Top Header */}
      <header className="bg-[#0B3B70] text-white border-b border-blue-900">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <BatonLogo variant="light" />
            <span className="hidden sm:inline-block h-6 w-px bg-white/20" />
            <div>
              <div className="text-[11px] uppercase tracking-wider text-blue-200 font-semibold">
                Client Approval &amp; Billing Portal
              </div>
              <div className="text-sm font-bold">{client.name}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {accessibleClients.length > 1 && (
              <select
                value={client.id}
                onChange={(e) => setSelectedClientId(e.target.value)}
                className="rounded-lg bg-white/10 border border-white/25 px-3 py-1.5 text-xs font-medium text-white focus:outline-none"
              >
                {accessibleClients.map((c) => (
                  <option key={c.id} value={c.id} className="text-slate-900">
                    {c.name}
                  </option>
                ))}
              </select>
            )}

            {hasAgencyRoles && (
              <select
                aria-label="Switch active role"
                value={activeRole}
                onChange={(e) => switchActiveRole(e.target.value as RoleId)}
                className="rounded-lg bg-white text-[#0B3B70] px-3 py-1.5 text-xs font-semibold"
              >
                {(currentUser?.roles || []).map((r) => (
                  <option key={r} value={r}>
                    Working as: {getRoleLabel(r)}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={signOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      {/* Portal Tabs */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center gap-2 overflow-x-auto py-2.5">
          {[
            {
              id: 'approvals' as const,
              label: `Pending Approvals (${awaitingPieceApprovals.length + awaitingGreenlightPlans.length})`,
              icon: ShieldCheck,
            },
            { id: 'plans' as const, label: `Monthly Plans (${allClientPlans.length})`, icon: CalendarClock },
            { id: 'live' as const, label: `Live Posts (${postedPieces.length})`, icon: ExternalLink },
            { id: 'billing' as const, label: `Invoices & Receipts (${clientInvoices.length})`, icon: ReceiptIcon },
            { id: 'reports' as const, label: `Campaign Reports (${publishedReports.length})`, icon: BarChart3 },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#E8F0FA] text-[#0B3B70]'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Pending Approvals Tab */}
        {tab === 'approvals' && (
          <div className="space-y-6">
            {awaitingGreenlightPlans.length === 0 && awaitingPieceApprovals.length === 0 && (
              <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-2">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
                <h2 className="text-base font-bold text-slate-900">You&apos;re all caught up!</h2>
                <p className="text-xs text-slate-500">
                  No monthly plans or final deliverables are waiting for your approval right now.
                </p>
              </div>
            )}

            {/* Plans awaiting Greenlight */}
            {awaitingGreenlightPlans.map((plan) => {
              const previewInv = buildInvoiceFromPlan(
                plan,
                client,
                state.agencySettings,
                state.invoices.length,
                new Date()
              );
              return (
                <div
                  key={plan.id}
                  className="rounded-2xl border-2 border-[#0B3B70]/25 bg-white p-6 shadow-sm space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <span className="inline-flex items-center rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                        Step 3 · Monthly Plan Awaiting Greenlight
                      </span>
                      <h2 className="text-lg font-bold text-slate-900 mt-1.5">{plan.title}</h2>
                      <p className="text-xs text-slate-600 mt-1">{plan.strategySummary}</p>
                    </div>
                    <div className="text-right">
                      <div className="text-[11px] text-slate-500">Invoice issued at Greenlight</div>
                      <div className="text-lg font-extrabold text-[#0B3B70]">
                        {formatCurrency(previewInv.totalAmount, previewInv.currency)}
                      </div>
                    </div>
                  </div>

                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                    {plan.items.map((item) => (
                      <div key={item.id} className="p-3.5 bg-slate-50/40 text-xs space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">{item.title}</span>
                          <span className="text-slate-500">
                            {item.platform} · Target {formatShortDate(item.scheduledPostDate)}
                            {item.boostPlanned &&
                              ` · Boost ${formatCurrency(item.boostBudget, client.currency)}`}
                          </span>
                        </div>
                        <p className="text-slate-600">{item.caption}</p>
                        <div className="text-[#0B3B70] font-medium">{item.hashtags}</div>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleGreenlight(plan)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Greenlight Plan &amp; Start Production
                    </button>
                    <button
                      type="button"
                      onClick={() => setPlanRevisionId(plan.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#D9232E] hover:bg-red-50"
                    >
                      <MessageSquareWarning className="w-4 h-4" />
                      Request plan edits
                    </button>
                  </div>

                  {planRevisionId === plan.id && (
                    <div className="pt-2 space-y-2">
                      <textarea
                        rows={2}
                        placeholder="What should our planner adjust?"
                        value={planRevisionNote}
                        onChange={(e) => setPlanRevisionNote(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          requestPlanEdits(plan.id, planRevisionNote, {
                            name: currentUser?.fullName || client.primaryContactName,
                            role: 'client',
                          });
                          setPlanRevisionNote('');
                          setPlanRevisionId(null);
                        }}
                        className="rounded-lg bg-[#D9232E] px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Send Feedback
                      </button>
                    </div>
                  )}
                </div>
              );
            })}

            {/* Final Creative Pieces awaiting Client Approval */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {awaitingPieceApprovals.map((piece) => {
                const latest = [...piece.versions].sort(
                  (a, b) => b.versionNumber - a.versionNumber
                )[0];
                return (
                  <div
                    key={piece.id}
                    className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm flex flex-col"
                  >
                    <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                      <div>
                        <div className="text-sm font-bold text-slate-900">{piece.title}</div>
                        <div className="text-[11px] text-slate-500">
                          {piece.platform} · Target post {formatShortDate(piece.scheduledPostDate)}
                        </div>
                      </div>
                      <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                        v{latest?.versionNumber || 1}
                      </span>
                    </div>

                    {latest?.files[0] && (
                      <div className="bg-slate-900 p-4">
                        <FilePreviewThumbnail
                          fileRef={latest.files[0]}
                          className="max-h-56 w-auto object-contain"
                        />
                      </div>
                    )}

                    <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                      <div className="text-xs space-y-1.5">
                        <div className="font-semibold text-slate-700">Caption &amp; Hashtags</div>
                        <p className="text-slate-600">{piece.caption}</p>
                        <p className="text-[#0B3B70] font-medium">{piece.hashtags}</p>
                      </div>

                      <div className="pt-3 border-t border-slate-100 space-y-2">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => handleApprovePiece(piece)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Approve for Posting
                          </button>
                          <button
                            type="button"
                            onClick={() => setRevisionPieceId(piece.id)}
                            className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-[#D9232E] hover:bg-red-50"
                          >
                            Request Revision
                          </button>
                        </div>

                        {revisionPieceId === piece.id && (
                          <div className="space-y-2 pt-2">
                            <textarea
                              rows={2}
                              placeholder="Tell Faith & Hope what to revise..."
                              value={revisionFeedback}
                              onChange={(e) => setRevisionFeedback(e.target.value)}
                              className="w-full rounded-lg border border-red-300 px-3 py-2 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                requestPieceRevision(piece.id, revisionFeedback, {
                                  name: currentUser?.fullName || client.primaryContactName,
                                  role: 'client',
                                });
                                setRevisionFeedback('');
                                setRevisionPieceId(null);
                              }}
                              className="rounded-lg bg-[#D9232E] px-3 py-1.5 text-xs font-semibold text-white"
                            >
                              Submit Revision Request
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Monthly Plans Tab */}
        {tab === 'plans' && (
          <div className="space-y-3">
            {allClientPlans.map((plan) => (
              <div
                key={plan.id}
                className="rounded-xl border border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-4"
              >
                <div>
                  <div className="text-sm font-bold text-slate-900">{plan.title}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{plan.strategySummary}</div>
                </div>
                <span className="rounded-full bg-[#E8F0FA] px-3 py-1 text-xs font-semibold text-[#0B3B70] capitalize">
                  {plan.stage.replace('_', ' ')}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Live Posts Tab */}
        {tab === 'live' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {postedPieces.map((p) => (
              <div key={p.id} className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="font-bold text-sm text-slate-900">{p.title}</div>
                  <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                    {p.platform}
                  </span>
                </div>
                <div className="text-xs text-slate-500">Posted {formatDateTime(p.postedAt)}</div>
                {p.livePostLink && (
                  <a
                    href={p.livePostLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B3B70] hover:underline break-all"
                  >
                    {p.livePostLink}
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Invoices & Receipts Tab */}
        {tab === 'billing' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Invoices</h3>
              {clientInvoices.map((inv) => (
                <div
                  key={inv.id}
                  className="rounded-lg border border-slate-200 p-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900">{inv.invoiceNumber}</div>
                    <div className="text-slate-500">
                      Issued {formatShortDate(inv.issueDate)} · Due {formatShortDate(inv.dueDate)}
                    </div>
                  </div>
                  <div className="text-right space-y-1">
                    <div className="font-bold text-[#0B3B70]">
                      {formatCurrency(inv.totalAmount, inv.currency)}
                    </div>
                    <button
                      type="button"
                      onClick={() => setPrintDoc({ kind: 'invoice', invoice: inv })}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-[#0B3B70]"
                    >
                      <Printer className="w-3 h-3" />
                      Print / PDF
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Official Receipts</h3>
              {clientReceipts.map((rcp) => (
                <div
                  key={rcp.id}
                  className="rounded-lg border border-slate-200 p-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900">{rcp.receiptNumber}</div>
                    <div className="text-slate-500">
                      {formatShortDate(rcp.issuedAt)} · {rcp.paymentMethod}
                    </div>
                  </div>
                  <div className="text-right space-y-1">
                    <div className="font-bold text-emerald-700">
                      {formatCurrency(rcp.amount, rcp.currency)}
                    </div>
                    <button
                      type="button"
                      onClick={() => setPrintDoc({ kind: 'receipt', receipt: rcp })}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-[#0B3B70]"
                    >
                      <Printer className="w-3 h-3" />
                      Print / PDF
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Campaign Reports Tab */}
        {tab === 'reports' && (
          <div className="space-y-4">
            {publishedReports.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                No month-end campaign reports have been published yet.
              </div>
            ) : (
              publishedReports.map((rep) => (
                <div
                  key={rep.id}
                  className="rounded-xl border border-slate-200 bg-white p-5 flex flex-wrap items-center justify-between gap-4"
                >
                  <div>
                    <div className="text-sm font-bold text-slate-900">{rep.title}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {getMonthLabel(rep.monthKey)} · {rep.postedCount}/{rep.plannedCount} posted (
                      {rep.onSchedulePercent}% on schedule) · {rep.totalReach.toLocaleString()} reach
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPrintDoc({ kind: 'report', report: rep })}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B3B70] px-3.5 py-2 text-xs font-semibold text-white"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    View / Save PDF
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </main>

      <footer className="max-w-6xl mx-auto px-6 py-8 flex items-center justify-between text-xs text-slate-400">
        <FaithAndHopeBadge size="sm" />
        <span>If it didn&apos;t happen in BATON, it didn&apos;t happen.</span>
      </footer>

      {printDoc && (
        <PrintableDocumentModal doc={printDoc} onClose={() => setPrintDoc(null)} />
      )}
    </div>
  );
};
