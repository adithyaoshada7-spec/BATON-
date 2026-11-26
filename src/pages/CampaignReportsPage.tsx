import React, { useState } from 'react';
import { BarChart3, CheckCircle2, Printer, Send } from 'lucide-react';
import { PrintableDocPayload, PrintableDocumentModal } from '../components/PrintableDocument';
import { useBaton } from '../context/BatonContext';
import { formatCurrency, getMonthLabel } from '../lib/formatters';

export const CampaignReportsPage: React.FC = () => {
  const { state, generateOrUpdateCampaignReport, publishCampaignReport } = useBaton();
  const [selectedClientId, setSelectedClientId] = useState(state.clients[0]?.id || '');
  const [monthKey, setMonthKey] = useState('2026-11');
  const [summaryDraft, setSummaryDraft] = useState(
    'Strong creative turnaround and consistent paid boost efficiency across key retail conversion posts.'
  );
  const [printDoc, setPrintDoc] = useState<PrintableDocPayload | null>(null);

  const handleCompile = (e: React.FormEvent) => {
    e.preventDefault();
    generateOrUpdateCampaignReport({
      clientId: selectedClientId,
      monthKey,
      executiveSummary: summaryDraft.trim(),
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Campaign reports</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Step 7: Auto-compile month-end performance from live BATON posts and boost results, publish to Client Portal, or export PDF.
        </p>
      </div>

      {/* Auto-Compile Generator */}
      <form
        onSubmit={handleCompile}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4 text-xs"
      >
        <div className="font-bold text-sm text-[#0B3B70] flex items-center gap-1.5">
          <BarChart3 className="w-4 h-4" />
          Compile Month-End Report
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Client</label>
            <select
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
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
            <label className="block font-semibold text-slate-700 mb-1">Month</label>
            <input
              type="month"
              value={monthKey}
              onChange={(e) => setMonthKey(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full rounded-lg bg-[#0B3B70] px-4 py-2 font-bold text-white hover:bg-[#072950]"
            >
              Compile From Live Posts
            </button>
          </div>
        </div>
        <div>
          <label className="block font-semibold text-slate-700 mb-1">
            Account Manager Executive Summary
          </label>
          <textarea
            rows={2}
            value={summaryDraft}
            onChange={(e) => setSummaryDraft(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </div>
      </form>

      {/* Existing Reports */}
      <div className="space-y-3">
        {state.reports.map((rep) => {
          const client = state.clients.find((c) => c.id === rep.clientId);
          return (
            <div
              key={rep.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#0B3B70]">
                      {getMonthLabel(rep.monthKey)}
                    </span>
                    {rep.publishedToClient ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        <CheckCircle2 className="w-3 h-3" />
                        Published to Client Portal
                      </span>
                    ) : (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        Internal Draft
                      </span>
                    )}
                  </div>
                  <h2 className="text-base font-bold text-slate-900 mt-1">{rep.title}</h2>
                  <p className="text-xs text-slate-600 mt-1">{rep.executiveSummary}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!rep.publishedToClient && (
                    <button
                      type="button"
                      onClick={() => publishCampaignReport(rep.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Publish to Client Portal
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPrintDoc({ kind: 'report', report: rep })}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print / Save PDF
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t border-slate-100 text-xs">
                <div>
                  <div className="text-slate-400">Posted</div>
                  <div className="font-bold text-slate-900">
                    {rep.postedCount} / {rep.plannedCount} ({rep.onSchedulePercent}% on time)
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Boost Spend</div>
                  <div className="font-bold text-slate-900">
                    {formatCurrency(rep.totalBoostSpend, client?.currency || 'LKR')}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Reach</div>
                  <div className="font-bold text-slate-900">{rep.totalReach.toLocaleString()}</div>
                </div>
                <div>
                  <div className="text-slate-400">Engagements</div>
                  <div className="font-bold text-slate-900">
                    {rep.totalEngagements.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Link Clicks / Conv.</div>
                  <div className="font-bold text-slate-900">
                    {rep.totalClicks.toLocaleString()} / {rep.totalConversions.toLocaleString()}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {printDoc && (
        <PrintableDocumentModal doc={printDoc} onClose={() => setPrintDoc(null)} />
      )}
    </div>
  );
};
