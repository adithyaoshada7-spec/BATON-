import React, { useMemo, useState } from 'react';
import { LayoutGrid, List, Plus, Search, X } from 'lucide-react';
import { SlaBadge, SlaDot } from '../components/SlaBadge';
import { useBaton } from '../context/BatonContext';
import { formatShortDate } from '../lib/formatters';
import { computeSlaStatus, isPastPostDate } from '../lib/sla';
import {
  ContentFormat,
  ContentPiece,
  FORMAT_META,
  getRoleLabel,
  PIECE_STAGE_META,
  PieceStage,
} from '../types/baton';

interface ContentPipelinePageProps {
  onSelectPiece: (piece: ContentPiece) => void;
}

const STAGES: PieceStage[] = [
  'produce',
  'creative_review',
  'am_review',
  'client_approval',
  'posting',
  'posted',
];

export const ContentPipelinePage: React.FC<ContentPipelinePageProps> = ({ onSelectPiece }) => {
  const { state, now, createAdHocPiece } = useBaton();
  const [viewMode, setViewMode] = useState<'board' | 'table'>('board');
  const [clientFilter, setClientFilter] = useState<string>('all');
  const [platformFilter, setPlatformFilter] = useState<string>('all');
  const [slaFilter, setSlaFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showNewModal, setShowNewModal] = useState(false);

  // New Piece Form State
  const [newClientId, setNewClientId] = useState(state.clients[0]?.id || '');
  const [newTitle, setNewTitle] = useState('');
  const [newPlatform, setNewPlatform] = useState('Instagram');
  const [newFormat, setNewFormat] = useState<ContentFormat>('static');
  const [newPostDate, setNewPostDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 5);
    return d.toISOString().slice(0, 10);
  });
  const [newBrief, setNewBrief] = useState('');
  const [newCaption, setNewCaption] = useState('');
  const [newHashtags, setNewHashtags] = useState('');

  const filteredPieces = useMemo(() => {
    return state.pieces.filter((p) => {
      if (clientFilter !== 'all' && p.clientId !== clientFilter) return false;
      if (platformFilter !== 'all' && p.platform !== platformFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const clientName = state.clients.find((c) => c.id === p.clientId)?.name.toLowerCase() || '';
        if (
          !p.title.toLowerCase().includes(q) &&
          !clientName.includes(q) &&
          !p.caption.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      if (slaFilter !== 'all') {
        const sla = computeSlaStatus(p.stageEnteredAt, p.stage, state.agencySettings, now);
        const past = isPastPostDate(p.scheduledPostDate, p.stage, now);
        if (slaFilter === 'attention' && sla.level === 'on_time' && !past) return false;
        if (slaFilter === 'over_limit' && sla.level !== 'over_limit') return false;
      }
      return true;
    });
  }, [state.pieces, state.clients, state.agencySettings, now, clientFilter, platformFilter, slaFilter, searchQuery]);

  const handleCreatePiece = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newClientId) return;
    createAdHocPiece({
      clientId: newClientId,
      title: newTitle.trim(),
      platform: newPlatform,
      format: newFormat,
      scheduledPostDate: newPostDate,
      creativeBrief: newBrief.trim(),
      caption: newCaption.trim(),
      hashtags: newHashtags.trim(),
      boostPlanned: false,
      boostBudget: 0,
    });
    setNewTitle('');
    setNewBrief('');
    setNewCaption('');
    setNewHashtags('');
    setShowNewModal(false);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Content pipeline</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Track every piece from Produce → Creative review → AM check → Client approval → Posting pack → Posted.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold ${
                viewMode === 'board' ? 'bg-[#0B3B70] text-white' : 'text-slate-600'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Board
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold ${
                viewMode === 'table' ? 'bg-[#0B3B70] text-white' : 'text-slate-600'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Table
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B3B70] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#072950]"
          >
            <Plus className="w-3.5 h-3.5" />
            New piece
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-3 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search pieces, captions, or clients..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-lg border border-slate-200 pl-8 pr-3 py-1.5 text-xs focus:border-[#0B3B70] focus:outline-none"
          />
        </div>
        <select
          value={clientFilter}
          onChange={(e) => setClientFilter(e.target.value)}
          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700"
        >
          <option value="all">All Clients</option>
          {state.clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={platformFilter}
          onChange={(e) => setPlatformFilter(e.target.value)}
          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700"
        >
          <option value="all">All Platforms</option>
          <option value="Instagram">Instagram</option>
          <option value="Facebook">Facebook</option>
          <option value="TikTok">TikTok</option>
          <option value="YouTube">YouTube</option>
          <option value="LinkedIn">LinkedIn</option>
        </select>
        <select
          value={slaFilter}
          onChange={(e) => setSlaFilter(e.target.value)}
          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700"
        >
          <option value="all">All SLA States</option>
          <option value="attention">Needs Attention (70%+ / Over / Late)</option>
          <option value="over_limit">Over Time Limit Only</option>
        </select>
      </div>

      {/* Board View */}
      {viewMode === 'board' ? (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {STAGES.map((stage) => {
            const items = filteredPieces.filter((p) => p.stage === stage);
            return (
              <div
                key={stage}
                className="w-[290px] shrink-0 rounded-xl bg-slate-100/80 border border-slate-200/80 flex flex-col max-h-[72vh]"
              >
                <div className="px-3.5 py-2.5 border-b border-slate-200/80 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-slate-800">
                      {PIECE_STAGE_META[stage].label}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {PIECE_STAGE_META[stage].step}
                    </div>
                  </div>
                  <span className="rounded-full bg-white border border-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                    {items.length}
                  </span>
                </div>

                <div className="p-2.5 space-y-2.5 overflow-y-auto flex-1">
                  {items.length === 0 ? (
                    <div className="text-center py-6 text-[11px] text-slate-400">
                      No pieces in {PIECE_STAGE_META[stage].label}
                    </div>
                  ) : (
                    items.map((piece) => {
                      const client = state.clients.find((c) => c.id === piece.clientId);
                      const assignee = state.profiles.find((u) => u.id === piece.assigneeId);
                      const sla = computeSlaStatus(
                        piece.stageEnteredAt,
                        piece.stage,
                        state.agencySettings,
                        now
                      );
                      const past = isPastPostDate(piece.scheduledPostDate, piece.stage, now);
                      return (
                        <button
                          key={piece.id}
                          type="button"
                          onClick={() => onSelectPiece(piece)}
                          className="w-full text-left rounded-xl border border-slate-200 bg-white p-3 shadow-sm hover:border-[#0B3B70] transition-all space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#0B3B70]">
                              {client?.name}
                            </span>
                            {piece.stage !== 'posted' && <SlaDot level={sla.level} />}
                          </div>
                          <div className="text-xs font-bold text-slate-900 leading-snug">
                            {piece.title}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {piece.platform} · {FORMAT_META[piece.format].label}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Post {formatShortDate(piece.scheduledPostDate)}
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-1 pt-1 border-t border-slate-100">
                            <span className="text-[10px] font-medium text-slate-600 truncate max-w-[140px]">
                              {getRoleLabel(piece.holderRole)}
                              {assignee ? ` · ${assignee.fullName.split(' ')[0]}` : ''}
                            </span>
                            {past && (
                              <span className="rounded px-1.5 py-0.5 text-[10px] font-semibold bg-red-50 text-[#D9232E]">
                                past post date
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Table View */
        <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto shadow-sm">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-4">Piece</th>
                <th className="py-3 px-4">Client</th>
                <th className="py-3 px-4">Stage</th>
                <th className="py-3 px-4">Baton Holder</th>
                <th className="py-3 px-4">Target Post</th>
                <th className="py-3 px-4">SLA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredPieces.map((piece) => {
                const client = state.clients.find((c) => c.id === piece.clientId);
                const assignee = state.profiles.find((u) => u.id === piece.assigneeId);
                const sla = computeSlaStatus(
                  piece.stageEnteredAt,
                  piece.stage,
                  state.agencySettings,
                  now
                );
                const past = isPastPostDate(piece.scheduledPostDate, piece.stage, now);
                return (
                  <tr
                    key={piece.id}
                    onClick={() => onSelectPiece(piece)}
                    className="hover:bg-slate-50 cursor-pointer"
                  >
                    <td className="py-3 px-4 font-bold text-slate-900">
                      <div>{piece.title}</div>
                      <div className="font-normal text-[11px] text-slate-500">
                        {piece.platform} · {FORMAT_META[piece.format].label}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{client?.name}</td>
                    <td className="py-3 px-4 font-medium text-[#0B3B70]">
                      {PIECE_STAGE_META[piece.stage].label}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {getRoleLabel(piece.holderRole)}
                      {assignee ? ` (${assignee.fullName})` : ''}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{piece.scheduledPostDate}</td>
                    <td className="py-3 px-4">
                      <SlaBadge sla={sla} pastPostDate={past} compact />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* New Ad-hoc Piece Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreatePiece}
            className="max-w-lg w-full rounded-2xl bg-white p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">New Pipeline Deliverable</h2>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Client</label>
                <select
                  value={newClientId}
                  onChange={(e) => setNewClientId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                >
                  {state.clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Post Date</label>
                <input
                  type="date"
                  required
                  value={newPostDate}
                  onChange={(e) => setNewPostDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                />
              </div>
            </div>

            <div className="text-xs">
              <label className="block font-semibold text-slate-700 mb-1">Deliverable Title</label>
              <input
                type="text"
                required
                placeholder="e.g. Black Friday Flash Offer"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Platform</label>
                <select
                  value={newPlatform}
                  onChange={(e) => setNewPlatform(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                >
                  <option>Instagram</option>
                  <option>Facebook</option>
                  <option>TikTok</option>
                  <option>YouTube</option>
                  <option>LinkedIn</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Format &amp; Specialist</label>
                <select
                  value={newFormat}
                  onChange={(e) => setNewFormat(e.target.value as ContentFormat)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                >
                  {(Object.keys(FORMAT_META) as ContentFormat[]).map((fmt) => (
                    <option key={fmt} value={fmt}>
                      {FORMAT_META[fmt].label} ({getRoleLabel(FORMAT_META[fmt].role)})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="text-xs">
              <label className="block font-semibold text-slate-700 mb-1">Creative Brief</label>
              <textarea
                rows={2}
                value={newBrief}
                onChange={(e) => setNewBrief(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div className="text-xs">
              <label className="block font-semibold text-slate-700 mb-1">Caption</label>
              <textarea
                rows={2}
                value={newCaption}
                onChange={(e) => setNewCaption(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div className="text-xs">
              <label className="block font-semibold text-slate-700 mb-1">Hashtags</label>
              <input
                type="text"
                value={newHashtags}
                onChange={(e) => setNewHashtags(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0B3B70] px-4 py-2 text-xs font-semibold text-white"
              >
                Launch to Produce
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
