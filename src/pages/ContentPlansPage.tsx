import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Plus,
  Receipt,
  Share2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { ShareReviewLinkModal } from '../components/ShareReviewLinkModal';
import { useBaton } from '../context/BatonContext';
import { formatCurrency, formatShortDate, getMonthLabel } from '../lib/formatters';
import { buildInvoiceFromPlan } from '../services/batonStore';
import {
  AppPage,
  ContentFormat,
  FORMAT_META,
  PLAN_STAGE_ORDER,
  PlanStage,
} from '../types/baton';

interface ContentPlansPageProps {
  onNavigate: (page: AppPage) => void;
}

export const ContentPlansPage: React.FC<ContentPlansPageProps> = ({ onNavigate }) => {
  const {
    state,
    activeRole,
    createPlan,
    updatePlan,
    advancePlanStage,
    addPlanItem,
    deletePlanItem,
    greenlightPlan,
  } = useBaton();

  const canShareReviewLink = activeRole === 'admin_ceo' || activeRole === 'account_manager';

  const [selectedPlanId, setSelectedPlanId] = useState(
    state.plans.find((p) => p.stage !== 'greenlit')?.id || state.plans[0]?.id || ''
  );
  const [showCreatePlanModal, setShowCreatePlanModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);

  // Create Plan form
  const [newPlanClientId, setNewPlanClientId] = useState(state.clients[0]?.id || '');

  useEffect(() => {
    if (!newPlanClientId && state.clients[0]) {
      setNewPlanClientId(state.clients[0].id);
    }
  }, [newPlanClientId, state.clients]);

  useEffect(() => {
    if (!selectedPlanId && state.plans[0]) {
      setSelectedPlanId(
        state.plans.find((p) => p.stage !== 'greenlit')?.id || state.plans[0].id
      );
    }
  }, [selectedPlanId, state.plans]);
  const [newPlanTitle, setNewPlanTitle] = useState('');
  const [newPlanMonth, setNewPlanMonth] = useState('2026-12');
  const [newPlanBrief, setNewPlanBrief] = useState('');

  // Add Plan Item form
  const [itemTitle, setItemTitle] = useState('');
  const [itemPlatform, setItemPlatform] = useState('Instagram');
  const [itemFormat, setItemFormat] = useState<ContentFormat>('static');
  const [itemDate, setItemDate] = useState('2026-12-10');
  const [itemCaption, setItemCaption] = useState('');
  const [itemHashtags, setItemHashtags] = useState('');
  const [itemBrief, setItemBrief] = useState('');
  const [itemBoostPlanned, setItemBoostPlanned] = useState(false);
  const [itemBoostBudget, setItemBoostBudget] = useState('0');

  const selectedPlan = useMemo(
    () => state.plans.find((p) => p.id === selectedPlanId) || state.plans[0],
    [state.plans, selectedPlanId]
  );

  const selectedClient = selectedPlan
    ? state.clients.find((c) => c.id === selectedPlan.clientId)
    : undefined;

  const previewInvoice = useMemo(() => {
    if (!selectedPlan || !selectedClient) return null;
    return buildInvoiceFromPlan(
      selectedPlan,
      selectedClient,
      state.agencySettings,
      state.invoices.length,
      new Date()
    );
  }, [selectedPlan, selectedClient, state.agencySettings, state.invoices.length]);

  const handleCreatePlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlanTitle.trim()) return;
    const plan = createPlan({
      clientId: newPlanClientId,
      title: newPlanTitle.trim(),
      monthKey: newPlanMonth,
      briefNotes: newPlanBrief.trim(),
      strategySummary: '',
      promotionNotes: '',
    });
    setSelectedPlanId(plan.id);
    setNewPlanTitle('');
    setNewPlanBrief('');
    setShowCreatePlanModal(false);
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan || !itemTitle.trim()) return;
    addPlanItem(selectedPlan.id, {
      title: itemTitle.trim(),
      platform: itemPlatform,
      format: itemFormat,
      scheduledPostDate: itemDate,
      caption: itemCaption.trim(),
      hashtags: itemHashtags.trim(),
      creativeBrief: itemBrief.trim(),
      boostPlanned: itemBoostPlanned,
      boostBudget: itemBoostPlanned ? Number(itemBoostBudget) || 0 : 0,
    });
    setItemTitle('');
    setItemCaption('');
    setItemHashtags('');
    setItemBrief('');
    setItemBoostPlanned(false);
    setItemBoostBudget('0');
  };

  const handleGreenlight = () => {
    if (!selectedPlan) return;
    greenlightPlan(selectedPlan.id);
  };

  const getNextPlanStage = (current: PlanStage): PlanStage | null => {
    const idx = PLAN_STAGE_ORDER.findIndex((s) => s.id === current);
    if (idx === -1 || idx >= PLAN_STAGE_ORDER.length - 1) return null;
    return PLAN_STAGE_ORDER[idx + 1].id;
  };

  const linkedReviewLink = selectedPlan
    ? state.reviewLinks.find((r) => r.planId === selectedPlan.id && r.active)
    : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Content plans</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Steps 1–3: Brief → Strategy → Titles &amp; Captions → Promotion check → Client Greenlight (spawns pipeline + invoice).
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreatePlanModal(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B3B70] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#072950]"
        >
          <Plus className="w-3.5 h-3.5" />
          New monthly plan
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left List of Monthly Plans */}
        <div className="lg:col-span-4 space-y-2.5">
          {state.plans.map((plan) => {
            const client = state.clients.find((c) => c.id === plan.clientId);
            const active = selectedPlan?.id === plan.id;
            return (
              <button
                key={plan.id}
                type="button"
                onClick={() => setSelectedPlanId(plan.id)}
                className={`w-full text-left rounded-xl border p-4 transition-all ${
                  active
                    ? 'border-[#0B3B70] bg-white ring-2 ring-[#0B3B70]/15 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#0B3B70]">
                    {client?.name}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      plan.stage === 'greenlit'
                        ? 'bg-emerald-50 text-emerald-700'
                        : plan.stage === 'client_greenlight'
                        ? 'bg-amber-50 text-amber-800'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {plan.stage === 'greenlit'
                      ? 'Greenlit'
                      : plan.stage === 'client_greenlight'
                      ? 'Awaiting Greenlight'
                      : plan.stage.replace('_', ' ')}
                  </span>
                </div>
                <div className="text-sm font-bold text-slate-900 mt-1">{plan.title}</div>
                <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-2">
                  <CalendarClock className="w-3.5 h-3.5" />
                  {getMonthLabel(plan.monthKey)} · {plan.items.length} planned posts
                </div>
              </button>
            );
          })}
        </div>

        {/* Right Plan Workspace */}
        <div className="lg:col-span-8">
          {selectedPlan && selectedClient ? (
            <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
              {/* Plan Header */}
              <div className="p-5 border-b border-slate-100 bg-slate-50/70 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-xs font-bold text-[#0B3B70]">{selectedClient.name}</div>
                    <h2 className="text-lg font-bold text-slate-900">{selectedPlan.title}</h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {canShareReviewLink && (
                      <button
                        type="button"
                        onClick={() => setShowShareModal(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B3B70] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#072950]"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        Share review link
                      </button>
                    )}
                    {linkedReviewLink && (
                      <a
                        href={`/review/${linkedReviewLink.token}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0B3B70] hover:bg-slate-50"
                      >
                        Open portal
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>

                {/* 6-Step Plan Progress */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {PLAN_STAGE_ORDER.map((st) => {
                    const currentIdx = PLAN_STAGE_ORDER.findIndex((s) => s.id === selectedPlan.stage);
                    const stIdx = PLAN_STAGE_ORDER.findIndex((s) => s.id === st.id);
                    const isDone = stIdx < currentIdx || selectedPlan.stage === 'greenlit';
                    const isCurrent = st.id === selectedPlan.stage;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        disabled={selectedPlan.stage === 'greenlit'}
                        onClick={() => {
                          if (st.id !== 'greenlit') {
                            advancePlanStage(selectedPlan.id, st.id);
                          }
                        }}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors ${
                          isCurrent
                            ? 'bg-[#0B3B70] text-white'
                            : isDone
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-white border border-slate-200 text-slate-500 hover:border-slate-300'
                        }`}
                      >
                        {st.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-5 space-y-6">
                {/* Brief, Strategy, Promotion Notes (Manual planning) */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      1. Brief Notes
                    </label>
                    <textarea
                      rows={3}
                      disabled={selectedPlan.stage === 'greenlit'}
                      value={selectedPlan.briefNotes}
                      onChange={(e) => updatePlan(selectedPlan.id, { briefNotes: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 p-2.5 disabled:bg-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      2. Monthly Strategy
                    </label>
                    <textarea
                      rows={3}
                      disabled={selectedPlan.stage === 'greenlit'}
                      value={selectedPlan.strategySummary}
                      onChange={(e) =>
                        updatePlan(selectedPlan.id, { strategySummary: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 p-2.5 disabled:bg-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      2c. Promotion &amp; Boost Plan
                    </label>
                    <textarea
                      rows={3}
                      disabled={selectedPlan.stage === 'greenlit'}
                      value={selectedPlan.promotionNotes}
                      onChange={(e) =>
                        updatePlan(selectedPlan.id, { promotionNotes: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 p-2.5 disabled:bg-slate-50"
                    />
                  </div>
                </div>

                {/* Planned Deliverables List */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Planned Posts &amp; Captions ({selectedPlan.items.length})
                    </h3>
                  </div>

                  {selectedPlan.items.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-400">
                      {selectedPlan.stage === 'greenlit'
                        ? 'Deliverables from this plan are live in Content pipeline.'
                        : 'Add planned titles, captions, hashtags, and boost budgets below.'}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {selectedPlan.items.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/50 text-xs space-y-1.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="font-bold text-slate-900">{item.title}</span>
                              <span className="ml-2 text-slate-500">
                                {item.platform} · {FORMAT_META[item.format].label} · Post{' '}
                                {formatShortDate(item.scheduledPostDate)}
                              </span>
                            </div>
                            {selectedPlan.stage !== 'greenlit' && (
                              <button
                                type="button"
                                onClick={() => deletePlanItem(selectedPlan.id, item.id)}
                                className="text-slate-400 hover:text-[#D9232E]"
                                title="Remove planned post"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          {item.creativeBrief && (
                            <div className="text-slate-600">
                              <strong>Brief:</strong> {item.creativeBrief}
                            </div>
                          )}
                          <div className="text-slate-700">{item.caption}</div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[#0B3B70] font-medium">{item.hashtags}</span>
                            {item.boostPlanned && (
                              <span className="rounded bg-blue-50 border border-blue-200 px-2 py-0.5 text-[11px] font-semibold text-[#0B3B70]">
                                Boost: {formatCurrency(item.boostBudget, selectedClient.currency)}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Add Manual Planned Post Form */}
                  {selectedPlan.stage !== 'greenlit' && (
                    <form
                      onSubmit={handleAddItem}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3 text-xs"
                    >
                      <div className="font-bold text-slate-800">Add Planned Post</div>
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                        <input
                          type="text"
                          required
                          placeholder="Post title"
                          value={itemTitle}
                          onChange={(e) => setItemTitle(e.target.value)}
                          className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5"
                        />
                        <select
                          value={itemPlatform}
                          onChange={(e) => setItemPlatform(e.target.value)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                        >
                          <option>Instagram</option>
                          <option>Facebook</option>
                          <option>TikTok</option>
                          <option>YouTube</option>
                          <option>LinkedIn</option>
                        </select>
                        <select
                          value={itemFormat}
                          onChange={(e) => setItemFormat(e.target.value as ContentFormat)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                        >
                          {(Object.keys(FORMAT_META) as ContentFormat[]).map((f) => (
                            <option key={f} value={f}>
                              {FORMAT_META[f].label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          type="date"
                          required
                          value={itemDate}
                          onChange={(e) => setItemDate(e.target.value)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                        />
                        <input
                          type="text"
                          placeholder="Creative brief notes"
                          value={itemBrief}
                          onChange={(e) => setItemBrief(e.target.value)}
                          className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5"
                        />
                      </div>

                      <textarea
                        rows={2}
                        placeholder="Write caption manually..."
                        value={itemCaption}
                        onChange={(e) => setItemCaption(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5"
                      />

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-center">
                        <input
                          type="text"
                          placeholder="#Hashtags"
                          value={itemHashtags}
                          onChange={(e) => setItemHashtags(e.target.value)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5"
                        />
                        <label className="inline-flex items-center gap-2 text-slate-700 font-medium">
                          <input
                            type="checkbox"
                            checked={itemBoostPlanned}
                            onChange={(e) => setItemBoostPlanned(e.target.checked)}
                          />
                          Include Paid Boost
                        </label>
                        {itemBoostPlanned && (
                          <input
                            type="number"
                            min={0}
                            placeholder={`Boost (${selectedClient.currency})`}
                            value={itemBoostBudget}
                            onChange={(e) => setItemBoostBudget(e.target.value)}
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5"
                          />
                        )}
                      </div>

                      <button
                        type="submit"
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0B3B70] px-3.5 py-1.5 font-semibold text-white hover:bg-[#072950]"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Post to Plan
                      </button>
                    </form>
                  )}
                </div>

                {/* Step 3 Greenlight Automation Bar */}
                {selectedPlan.stage === 'greenlit' ? (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs">
                      <div className="font-bold text-emerald-800 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        Greenlit by {selectedPlan.greenlitByName} on{' '}
                        {formatShortDate(selectedPlan.greenlitAt)}
                      </div>
                      <p className="text-emerald-700 mt-0.5">
                        Production pieces launched to Content pipeline and invoice issued in Invoices &amp; receipts.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onNavigate('pipeline')}
                        className="rounded-lg bg-white border border-emerald-300 px-3 py-1.5 text-xs font-semibold text-emerald-800"
                      >
                        View Pipeline
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('invoices')}
                        className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        View Invoice
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border-2 border-[#0B3B70]/20 bg-[#E8F0FA]/50 p-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="text-xs space-y-1">
                      <div className="font-bold text-[#0B3B70] flex items-center gap-1.5">
                        <Receipt className="w-4 h-4" />
                        Step 3 · Greenlight Automation Preview
                      </div>
                      <p className="text-slate-600">
                        Greenlighting spawns <strong>{selectedPlan.items.length}</strong> piece(s) into{' '}
                        <strong>Produce</strong> and auto-issues an invoice for{' '}
                        <strong>
                          {previewInvoice
                            ? formatCurrency(previewInvoice.totalAmount, previewInvoice.currency)
                            : '—'}
                        </strong>
                        .
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {getNextPlanStage(selectedPlan.stage) &&
                        getNextPlanStage(selectedPlan.stage) !== 'greenlit' && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = getNextPlanStage(selectedPlan.stage);
                              if (next) advancePlanStage(selectedPlan.id, next);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                          >
                            Pass Baton Forward
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      <button
                        type="button"
                        disabled={selectedPlan.items.length === 0}
                        onClick={handleGreenlight}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-40 shadow-sm"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Greenlight Plan &amp; Issue Invoice
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-2">
              <CalendarClock className="w-8 h-8 text-slate-300 mx-auto" />
              <div className="text-sm font-bold text-slate-800">No monthly plans yet</div>
              <p className="text-xs text-slate-500">
                Create a client first in Clients, then click New monthly plan to start Step 1.
              </p>
            </div>
          )}
        </div>
      </div>

      {showShareModal && selectedClient && selectedPlan && (
        <ShareReviewLinkModal
          client={selectedClient}
          plan={selectedPlan}
          onClose={() => setShowShareModal(false)}
        />
      )}

      {/* Create Plan Modal */}
      {showCreatePlanModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreatePlan}
            className="max-w-md w-full rounded-2xl bg-white p-6 space-y-4 shadow-xl text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">New Monthly Content Plan</h2>
              <button
                type="button"
                onClick={() => setShowCreatePlanModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Client</label>
              <select
                value={newPlanClientId}
                onChange={(e) => setNewPlanClientId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                {state.clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Plan Title</label>
              <input
                type="text"
                required
                placeholder="e.g. January 2027 — New Year Campaign"
                value={newPlanTitle}
                onChange={(e) => setNewPlanTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Campaign Month</label>
              <input
                type="month"
                required
                value={newPlanMonth}
                onChange={(e) => setNewPlanMonth(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Initial Client Brief</label>
              <textarea
                rows={3}
                value={newPlanBrief}
                onChange={(e) => setNewPlanBrief(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreatePlanModal(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0B3B70] px-4 py-2 font-semibold text-white"
              >
                Create Plan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
