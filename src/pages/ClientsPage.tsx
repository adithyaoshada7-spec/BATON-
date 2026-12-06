import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  Download,
  FileUp,
  Plus,
  Share2,
  X,
} from 'lucide-react';
import { ShareReviewLinkModal } from '../components/ShareReviewLinkModal';
import { useBaton } from '../context/BatonContext';
import { downloadSingleFile, uploadDeliverableFile } from '../lib/fileStorage';
import { formatCurrency, formatFileSize, formatShortDate } from '../lib/formatters';
import {
  BillingModel,
  ContentFormat,
  ContentPiece,
  CurrencyCode,
  FORMAT_META,
  PIECE_STAGE_META,
} from '../types/baton';

interface ClientsPageProps {
  onSelectPiece: (piece: ContentPiece) => void;
}

export const ClientsPage: React.FC<ClientsPageProps> = ({ onSelectPiece }) => {
  const {
    state,
    currentUser,
    activeRole,
    createClient,
    updateClient,
    addClientFile,
    showToast,
  } = useBaton();

  const canShareReviewLink = activeRole === 'admin_ceo' || activeRole === 'account_manager';

  const [selectedClientId, setSelectedClientId] = useState(state.clients[0]?.id || '');
  const [activeTab, setActiveTab] = useState<
    'overview' | 'billing' | 'plans' | 'pipeline' | 'invoices'
  >('overview');
  const [showNewModal, setShowNewModal] = useState(false);
  const [creatingClient, setCreatingClient] = useState(false);
  const [createClientError, setCreateClientError] = useState<string | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);

  useEffect(() => {
    if (!selectedClientId && state.clients[0]) {
      setSelectedClientId(state.clients[0].id);
    }
  }, [selectedClientId, state.clients]);

  // New Client Modal state
  const [name, setName] = useState('');
  const [industry, setIndustry] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [billingModel, setBillingModel] = useState<BillingModel>('hybrid');
  const [currency, setCurrency] = useState<CurrencyCode>('LKR');
  const [retainer, setRetainer] = useState('180000');

  const client = state.clients.find((c) => c.id === selectedClientId) || state.clients[0];

  const clientFiles = client ? state.clientFiles.filter((f) => f.clientId === client.id) : [];
  const clientPlans = client ? state.plans.filter((p) => p.clientId === client.id) : [];
  const clientPieces = client ? state.pieces.filter((p) => p.clientId === client.id) : [];
  const clientInvoices = client ? state.invoices.filter((i) => i.clientId === client.id) : [];

  const handleUploadBrandFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!client || !e.target.files?.length) return;
    try {
      for (const file of Array.from(e.target.files)) {
        const ref = await uploadDeliverableFile(
          file,
          `clients/${client.id}`,
          currentUser?.fullName || 'Agency Staff',
          'brand-assets'
        );
        addClientFile(client.id, ref, 'brand_guide');
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not upload brand file.',
        'error'
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || creatingClient) return;
    setCreateClientError(null);
    setCreatingClient(true);
    try {
      const defaultAmId =
        currentUser?.id ||
        state.profiles.find((p) => p.roles.includes('account_manager') || p.roles.includes('admin_ceo'))
          ?.id ||
        '';
      const res = await createClient({
        name: name.trim(),
        industry: industry.trim() || 'Commercial Brand',
        primaryContactName: contactName.trim(),
        primaryContactEmail: contactEmail.trim(),
        primaryContactPhone: contactPhone.trim(),
        accountManagerId: defaultAmId,
        brandSummary: '',
        toneOfVoice: '',
        targetAudience: '',
        brandColors: ['#0B3B70', '#D9232E'],
        platforms: ['Instagram', 'Facebook'],
        billingModel,
        currency,
        monthlyRetainer: Number(retainer) || 0,
        applyVat: currency === 'LKR',
        applySscl: false,
        itemizedRates: {
          static: currency === 'LKR' ? 14000 : 75,
          carousel: currency === 'LKR' ? 20000 : 110,
          animation: currency === 'LKR' ? 28000 : 160,
          video_edit: currency === 'LKR' ? 25000 : 140,
          shoot: currency === 'LKR' ? 55000 : 350,
        },
        paymentTermsDays: 14,
      });

      if (!res.ok || !res.client) {
        setCreateClientError(
          res.error || 'Could not save client. Please check your permissions and try again.'
        );
        return;
      }

      setSelectedClientId(res.client.id);
      setName('');
      setIndustry('');
      setContactName('');
      setContactEmail('');
      setContactPhone('');
      setCreateClientError(null);
      setShowNewModal(false);
    } finally {
      setCreatingClient(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Clients</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            One home per client: brief, brand guide, billing rules, plans, pipeline, and invoices together.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setCreateClientError(null);
            setShowNewModal(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B3B70] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#072950]"
        >
          <Plus className="w-3.5 h-3.5" />
          Add client
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Client Directory List */}
        <div className="lg:col-span-4 space-y-2.5">
          {state.clients.map((c) => {
            const activeCount = state.pieces.filter(
              (p) => p.clientId === c.id && p.stage !== 'posted'
            ).length;
            const selected = client?.id === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedClientId(c.id)}
                className={`w-full text-left rounded-xl border p-4 transition-all ${
                  selected
                    ? 'border-[#0B3B70] bg-white ring-2 ring-[#0B3B70]/15 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-[#0B3B70]" />
                    <span className="text-sm font-bold text-slate-900">{c.name}</span>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                    {c.currency}
                  </span>
                </div>
                <div className="text-xs text-slate-500 mt-1">{c.industry}</div>
                <div className="text-[11px] text-slate-500 mt-2 flex items-center justify-between">
                  <span>{c.primaryContactName}</span>
                  <span className="font-semibold text-[#0B3B70]">
                    {activeCount} in pipeline
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Client Unified Workspace */}
        <div className="lg:col-span-8">
          {!client ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-2">
              <Briefcase className="w-8 h-8 text-slate-300 mx-auto" />
              <div className="text-sm font-bold text-slate-800">No clients added yet</div>
              <p className="text-xs text-slate-500">
                Click <strong>Add client</strong> above to onboard your first real customer workspace.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
              <div className="p-5 border-b border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{client.name}</h2>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {client.primaryContactName} · {client.primaryContactEmail} ·{' '}
                    {client.primaryContactPhone}
                  </div>
                </div>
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
              </div>

              {/* Tabs */}
              <div className="px-5 border-b border-slate-200 flex items-center gap-1 overflow-x-auto">
                {[
                  { id: 'overview' as const, label: 'Brief & Brand Guide' },
                  { id: 'billing' as const, label: 'Billing & Rates' },
                  { id: 'plans' as const, label: `Plans (${clientPlans.length})` },
                  { id: 'pipeline' as const, label: `Pipeline (${clientPieces.length})` },
                  { id: 'invoices' as const, label: `Invoices (${clientInvoices.length})` },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`px-3 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
                      activeTab === t.id
                        ? 'border-[#0B3B70] text-[#0B3B70]'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="p-5">
                {/* TAB: OVERVIEW */}
                {activeTab === 'overview' && (
                  <div className="space-y-5 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          Brand Strategy &amp; Summary
                        </label>
                        <textarea
                          rows={4}
                          value={client.brandSummary}
                          onChange={(e) =>
                            updateClient(client.id, { brandSummary: e.target.value })
                          }
                          className="w-full rounded-lg border border-slate-200 p-2.5"
                        />
                      </div>
                      <div className="space-y-3">
                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">
                            Tone of Voice
                          </label>
                          <input
                            type="text"
                            value={client.toneOfVoice}
                            onChange={(e) =>
                              updateClient(client.id, { toneOfVoice: e.target.value })
                            }
                            className="w-full rounded-lg border border-slate-200 px-3 py-2"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">
                            Target Audience
                          </label>
                          <input
                            type="text"
                            value={client.targetAudience}
                            onChange={(e) =>
                              updateClient(client.id, { targetAudience: e.target.value })
                            }
                            className="w-full rounded-lg border border-slate-200 px-3 py-2"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Brand Files */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="font-bold text-slate-800">
                          Brand Guides, Logos &amp; Reference Files ({clientFiles.length})
                        </div>
                        <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B3B70] px-3 py-1.5 font-semibold text-white cursor-pointer hover:bg-[#072950]">
                          <FileUp className="w-3.5 h-3.5" />
                          Upload file
                          <input
                            type="file"
                            multiple
                            onChange={handleUploadBrandFile}
                            className="hidden"
                          />
                        </label>
                      </div>
                      {clientFiles.length === 0 ? (
                        <div className="text-slate-400">No brand files uploaded yet.</div>
                      ) : (
                        <div className="space-y-2">
                          {clientFiles.map((f) => (
                            <div
                              key={f.id}
                              className="flex items-center justify-between rounded-lg bg-white border border-slate-200 px-3 py-2"
                            >
                              <div>
                                <div className="font-semibold text-slate-800">{f.fileName}</div>
                                <div className="text-[11px] text-slate-400">
                                  {formatFileSize(f.fileSize)} · Uploaded by {f.uploadedByName}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => downloadSingleFile(f)}
                                className="p-1.5 rounded hover:bg-slate-100 text-[#0B3B70]"
                              >
                                <Download className="w-4 h-4" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB: BILLING */}
                {activeTab === 'billing' && (
                  <div className="space-y-4 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          Billing Model
                        </label>
                        <select
                          value={client.billingModel}
                          onChange={(e) =>
                            updateClient(client.id, {
                              billingModel: e.target.value as BillingModel,
                            })
                          }
                          className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                        >
                          <option value="hybrid">Hybrid (Retainer + Boosts)</option>
                          <option value="retainer">Fixed Retainer</option>
                          <option value="itemized">Itemized Per Deliverable</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          Currency
                        </label>
                        <select
                          value={client.currency}
                          onChange={(e) =>
                            updateClient(client.id, { currency: e.target.value as CurrencyCode })
                          }
                          className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                        >
                          <option value="LKR">LKR (Sri Lankan Rupee)</option>
                          <option value="USD">USD ($)</option>
                          <option value="GBP">GBP (£)</option>
                          <option value="AUD">AUD (A$)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          Monthly Retainer ({client.currency})
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={client.monthlyRetainer}
                          onChange={(e) =>
                            updateClient(client.id, {
                              monthlyRetainer: Number(e.target.value) || 0,
                            })
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-2"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-6 rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                      <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                        <input
                          type="checkbox"
                          checked={client.applyVat}
                          onChange={(e) => updateClient(client.id, { applyVat: e.target.checked })}
                        />
                        Apply VAT ({state.agencySettings.defaultVatPercent}%)
                      </label>
                      <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                        <input
                          type="checkbox"
                          checked={client.applySscl}
                          onChange={(e) => updateClient(client.id, { applySscl: e.target.checked })}
                        />
                        Apply SSCL ({state.agencySettings.defaultSsclPercent}%)
                      </label>
                    </div>

                    <div>
                      <div className="font-bold text-slate-800 mb-2">
                        Itemized Deliverable Rates ({client.currency})
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {(Object.keys(FORMAT_META) as ContentFormat[]).map((fmt) => (
                          <div key={fmt}>
                            <label className="block text-[11px] font-medium text-slate-600 mb-1">
                              {FORMAT_META[fmt].label}
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={client.itemizedRates[fmt]}
                              onChange={(e) =>
                                updateClient(client.id, {
                                  itemizedRates: {
                                    ...client.itemizedRates,
                                    [fmt]: Number(e.target.value) || 0,
                                  },
                                })
                              }
                              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB: PLANS */}
                {activeTab === 'plans' && (
                  <div className="space-y-2.5 text-xs">
                    {clientPlans.map((p) => (
                      <div
                        key={p.id}
                        className="rounded-lg border border-slate-200 p-3 flex items-center justify-between"
                      >
                        <div>
                          <div className="font-bold text-slate-900">{p.title}</div>
                          <div className="text-slate-500">{p.strategySummary}</div>
                        </div>
                        <span className="rounded-full bg-[#E8F0FA] px-2.5 py-0.5 font-semibold text-[#0B3B70] capitalize">
                          {p.stage.replace('_', ' ')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* TAB: PIPELINE */}
                {activeTab === 'pipeline' && (
                  <div className="space-y-2 text-xs">
                    {clientPieces.map((piece) => (
                      <button
                        key={piece.id}
                        type="button"
                        onClick={() => onSelectPiece(piece)}
                        className="w-full text-left rounded-lg border border-slate-200 p-3 hover:border-[#0B3B70] flex items-center justify-between"
                      >
                        <div>
                          <div className="font-bold text-slate-900">{piece.title}</div>
                          <div className="text-slate-500">
                            {piece.platform} · Target {formatShortDate(piece.scheduledPostDate)}
                          </div>
                        </div>
                        <span className="font-semibold text-[#0B3B70]">
                          {PIECE_STAGE_META[piece.stage].label}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {/* TAB: INVOICES */}
                {activeTab === 'invoices' && (
                  <div className="space-y-2 text-xs">
                    {clientInvoices.map((inv) => (
                      <div
                        key={inv.id}
                        className="rounded-lg border border-slate-200 p-3 flex items-center justify-between"
                      >
                        <div>
                          <div className="font-bold text-slate-900">{inv.invoiceNumber}</div>
                          <div className="text-slate-500">
                            Issued {formatShortDate(inv.issueDate)} · Due {formatShortDate(inv.dueDate)}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-[#0B3B70]">
                            {formatCurrency(inv.totalAmount, inv.currency)}
                          </div>
                          <div className="text-[11px] uppercase font-semibold text-slate-500">
                            {inv.status.replace('_', ' ')}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* New Client Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateClient}
            className="max-w-lg w-full rounded-2xl bg-white p-6 space-y-4 shadow-xl text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">Add New Client</h2>
              <button
                type="button"
                disabled={creatingClient}
                onClick={() => {
                  setCreateClientError(null);
                  setShowNewModal(false);
                }}
                className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {createClientError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-[#D9232E]">
                <strong>Save failed:</strong> {createClientError}
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Brand Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Industry</label>
                <input
                  type="text"
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Contact Name</label>
                <input
                  type="text"
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Contact Email</label>
                <input
                  type="email"
                  required
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Phone</label>
                <input
                  type="text"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Billing Model</label>
                <select
                  value={billingModel}
                  onChange={(e) => setBillingModel(e.target.value as BillingModel)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                >
                  <option value="hybrid">Hybrid</option>
                  <option value="retainer">Retainer</option>
                  <option value="itemized">Itemized</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Currency</label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                >
                  <option value="LKR">LKR</option>
                  <option value="USD">USD</option>
                  <option value="GBP">GBP</option>
                  <option value="AUD">AUD</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Retainer Amount</label>
                <input
                  type="number"
                  min={0}
                  value={retainer}
                  onChange={(e) => setRetainer(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={creatingClient}
                onClick={() => {
                  setCreateClientError(null);
                  setShowNewModal(false);
                }}
                className="rounded-lg border border-slate-300 px-4 py-2 font-medium disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingClient}
                className="rounded-lg bg-[#0B3B70] px-4 py-2 font-semibold text-white hover:bg-[#072950] disabled:opacity-50"
              >
                {creatingClient ? 'Creating client...' : 'Create Client'}
              </button>
            </div>
          </form>
        </div>
      )}

      {showShareModal && client && (
        <ShareReviewLinkModal
          client={client}
          plan={clientPlans.find((p) => p.stage !== 'greenlit')}
          onClose={() => setShowShareModal(false)}
        />
      )}
    </div>
  );
};
