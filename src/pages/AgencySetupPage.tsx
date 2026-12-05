import React, { useEffect, useState } from 'react';
import { Database, RefreshCw, RotateCcw, Save, Settings } from 'lucide-react';
import { useBaton } from '../context/BatonContext';
import { CurrencyCode } from '../types/baton';

export const AgencySetupPage: React.FC = () => {
  const {
    state,
    supabaseStatus,
    syncing,
    refreshFromCloud,
    updateAgencySettings,
    resetDemoWorkspace,
  } = useBaton();
  const [draft, setDraft] = useState(state.agencySettings);

  useEffect(() => {
    setDraft(state.agencySettings);
  }, [state.agencySettings]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateAgencySettings(draft);
  };

  const toggleDay = (dayIndex: number) => {
    const exists = draft.workingDays.includes(dayIndex);
    const next = exists
      ? draft.workingDays.filter((d) => d !== dayIndex)
      : [...draft.workingDays, dayIndex].sort();
    setDraft({ ...draft, workingDays: next });
  };

  const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Agency setup</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure Faith &amp; Hope invoice identity, SLA hour limits, working-hours clock, and email alerts.
          </p>
        </div>

        {supabaseStatus.configured ? (
          <button
            type="button"
            disabled={syncing}
            onClick={() => refreshFromCloud()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0B3B70] hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing...' : 'Sync from Cloud'}
          </button>
        ) : (
          <button
            type="button"
            onClick={resetDemoWorkspace}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-[#D9232E] hover:bg-red-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Demo Data
          </button>
        )}
      </div>

      {/* Backend Connection Status Banner */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-3">
          <Database className="w-5 h-5 text-[#0B3B70]" />
          <div>
            <div className="font-bold text-slate-900">
              Storage Engine:{' '}
              {supabaseStatus.connected
                ? 'Supabase Connected (Live Postgres & Storage)'
                : supabaseStatus.configured
                ? 'Supabase Configured (Checking tables / Syncing)'
                : 'Local Browser Persistence + IndexedDB File Store (Ready for Supabase env)'}
            </div>
            <div className="text-slate-500">
              Schema migrations included at <code>supabase/migrations/0001_baton_schema.sql</code> and{' '}
              <code>0002_production_pilot.sql</code>.
            </div>
          </div>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-[11px] font-bold ${
            supabaseStatus.connected
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-blue-50 text-[#0B3B70]'
          }`}
        >
          {supabaseStatus.connected ? 'Cloud Synced' : 'Instant Local Mode'}
        </span>
      </div>

      <form onSubmit={handleSave} className="space-y-6 text-xs">
        {/* SLA Hour Limits & Working Hours */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-[#0B3B70] flex items-center gap-1.5">
            <Settings className="w-4 h-4" />
            Stage SLA Limits &amp; Working Hours Clock
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { key: 'produce' as const, label: 'Produce (hrs)' },
              { key: 'creative_review' as const, label: 'Creative review (hrs)' },
              { key: 'am_review' as const, label: 'AM check (hrs)' },
              { key: 'client_approval' as const, label: 'Client approval (hrs)' },
              { key: 'posting' as const, label: 'Posting (hrs)' },
            ].map((item) => (
              <div key={item.key}>
                <label className="block font-semibold text-slate-700 mb-1">{item.label}</label>
                <input
                  type="number"
                  min={1}
                  value={draft.stageSlaHours[item.key]}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      stageSlaHours: {
                        ...draft.stageSlaHours,
                        [item.key]: Math.max(1, Number(e.target.value) || 1),
                      },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-bold"
                />
              </div>
            ))}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Warning Trigger (%)
              </label>
              <input
                type="number"
                min={10}
                max={99}
                value={draft.slaWarningThresholdPercent}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    slaWarningThresholdPercent: Number(e.target.value) || 70,
                  })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-bold"
              />
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 space-y-3">
            <label className="inline-flex items-center gap-2 font-bold text-slate-800">
              <input
                type="checkbox"
                checked={draft.workingHoursOnly}
                onChange={(e) => setDraft({ ...draft, workingHoursOnly: e.target.checked })}
              />
              Pause SLA timer outside agency working hours &amp; weekends
            </label>

            {draft.workingHoursOnly && (
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <div className="flex items-center gap-2">
                  <span>Start hour:</span>
                  <input
                    type="number"
                    min={0}
                    max={23}
                    value={draft.workdayStartHour}
                    onChange={(e) =>
                      setDraft({ ...draft, workdayStartHour: Number(e.target.value) || 9 })
                    }
                    className="w-16 rounded border border-slate-300 px-2 py-1"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span>End hour:</span>
                  <input
                    type="number"
                    min={1}
                    max={24}
                    value={draft.workdayEndHour}
                    onChange={(e) =>
                      setDraft({ ...draft, workdayEndHour: Number(e.target.value) || 18 })
                    }
                    className="w-16 rounded border border-slate-300 px-2 py-1"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  {DAY_LABELS.map((lbl, idx) => (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => toggleDay(idx)}
                      className={`rounded px-2 py-1 font-semibold ${
                        draft.workingDays.includes(idx)
                          ? 'bg-[#0B3B70] text-white'
                          : 'bg-white border border-slate-300 text-slate-500'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Agency Details, Taxes & Bank */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-[#0B3B70]">
            Faith &amp; Hope Invoice Letterhead, Taxes &amp; Bank Details
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Agency Name</label>
              <input
                type="text"
                value={draft.agencyName}
                onChange={(e) => setDraft({ ...draft, agencyName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Billing Email</label>
              <input
                type="email"
                value={draft.email}
                onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Phone</label>
              <input
                type="text"
                value={draft.phone}
                onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Default Currency</label>
              <select
                value={draft.defaultCurrency}
                onChange={(e) =>
                  setDraft({ ...draft, defaultCurrency: e.target.value as CurrencyCode })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                <option value="LKR">LKR</option>
                <option value="USD">USD</option>
                <option value="GBP">GBP</option>
                <option value="AUD">AUD</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Default VAT (%)</label>
              <input
                type="number"
                step="0.5"
                value={draft.defaultVatPercent}
                onChange={(e) =>
                  setDraft({ ...draft, defaultVatPercent: Number(e.target.value) || 0 })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Default SSCL (%)</label>
              <input
                type="number"
                step="0.5"
                value={draft.defaultSsclPercent}
                onChange={(e) =>
                  setDraft({ ...draft, defaultSsclPercent: Number(e.target.value) || 0 })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Bank Name</label>
              <input
                type="text"
                value={draft.bankName}
                onChange={(e) => setDraft({ ...draft, bankName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Account Name</label>
              <input
                type="text"
                value={draft.bankAccountName}
                onChange={(e) => setDraft({ ...draft, bankAccountName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Account Number</label>
              <input
                type="text"
                value={draft.bankAccountNumber}
                onChange={(e) => setDraft({ ...draft, bankAccountNumber: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Onboarding Video URL</label>
              <input
                type="url"
                value={draft.onboardingVideoUrl}
                onChange={(e) => setDraft({ ...draft, onboardingVideoUrl: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B3B70] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#072950] shadow-sm"
          >
            <Save className="w-4 h-4" />
            Save Agency Setup
          </button>
        </div>
      </form>
    </div>
  );
};
