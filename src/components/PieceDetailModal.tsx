import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FileUp,
  History,
  MessageSquareWarning,
  RotateCcw,
  Share2,
  TrendingUp,
  X,
} from 'lucide-react';
import { useBaton } from '../context/BatonContext';
import { uploadDeliverableFile } from '../lib/fileStorage';
import { formatCurrency, formatDateTime, formatFileSize, formatShortDate } from '../lib/formatters';
import { computeSlaStatus, isPastPostDate } from '../lib/sla';
import {
  ContentPiece,
  FORMAT_META,
  getRoleLabel,
  PIECE_STAGE_META,
  PieceStage,
  StoredFileRef,
} from '../types/baton';
import { FilePreviewThumbnail, PostingPackCard } from './PostingPackCard';
import { ShareReviewLinkModal } from './ShareReviewLinkModal';
import { SlaBadge } from './SlaBadge';

interface PieceDetailModalProps {
  piece: ContentPiece;
  onClose: () => void;
}

const ORDERED_STAGES: PieceStage[] = [
  'produce',
  'creative_review',
  'am_review',
  'client_approval',
  'posting',
  'posted',
];

export const PieceDetailModal: React.FC<PieceDetailModalProps> = ({ piece, onClose }) => {
  const {
    state,
    now,
    currentUser,
    activeRole,
    updatePieceMeta,
    uploadPieceVersionAndSubmit,
    approvePieceStage,
    requestPieceRevision,
    recordBoostMetrics,
    showToast,
  } = useBaton();

  const client = state.clients.find((c) => c.id === piece.clientId);
  const assignee = state.profiles.find((p) => p.id === piece.assigneeId);
  const sla = computeSlaStatus(piece.stageEnteredAt, piece.stage, state.agencySettings, now);
  const pastPostDate = isPastPostDate(piece.scheduledPostDate, piece.stage, now);
  const pieceLogs = state.logs.filter((l) => l.pieceId === piece.id);

  // Local state for editing caption/brief
  const [editingCopy, setEditingCopy] = useState(false);
  const [captionDraft, setCaptionDraft] = useState(piece.caption);
  const [hashtagsDraft, setHashtagsDraft] = useState(piece.hashtags);
  const [briefDraft, setBriefDraft] = useState(piece.creativeBrief);

  // Upload state
  const [stagedFiles, setStagedFiles] = useState<StoredFileRef[]>([]);
  const [uploading, setUploading] = useState(false);
  const [versionNotes, setVersionNotes] = useState('');

  // Approval / Revision state
  const [approvalNote, setApprovalNote] = useState('');
  const [revisionNote, setRevisionNote] = useState('');
  const [showRevisionForm, setShowRevisionForm] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);

  const linkedPlan = piece.planId
    ? state.plans.find((pl) => pl.id === piece.planId)
    : undefined;

  // Boost metrics state
  const [boostSpend, setBoostSpend] = useState(String(piece.boostSpend ?? piece.boostBudget ?? 0));
  const [boostReach, setBoostReach] = useState(String(piece.boostReach ?? 0));
  const [boostImpressions, setBoostImpressions] = useState(String(piece.boostImpressions ?? 0));
  const [boostEngagements, setBoostEngagements] = useState(String(piece.boostEngagements ?? 0));
  const [boostClicks, setBoostClicks] = useState(String(piece.boostClicks ?? 0));
  const [boostConversions, setBoostConversions] = useState(String(piece.boostConversions ?? 0));

  const latestVersion = [...piece.versions].sort(
    (a, b) => b.versionNumber - a.versionNumber
  )[0];

  const isStaffAdminOrAm = activeRole === 'admin_ceo' || activeRole === 'account_manager';
  const canEditCopy =
    piece.stage !== 'posting' &&
    piece.stage !== 'posted' &&
    (isStaffAdminOrAm || activeRole === 'planner_writer');

  const canUpload =
    piece.stage === 'produce' &&
    (activeRole === 'admin_ceo' || activeRole === piece.holderRole || activeRole === 'account_manager');

  const canReviewGate =
    (piece.stage === 'creative_review' &&
      (activeRole === 'head_of_creative' || activeRole === 'admin_ceo')) ||
    (piece.stage === 'am_review' &&
      (activeRole === 'account_manager' || activeRole === 'admin_ceo')) ||
    (piece.stage === 'client_approval' &&
      (activeRole === 'client' || activeRole === 'admin_ceo' || activeRole === 'account_manager'));

  const canPublish =
    piece.stage === 'posting' &&
    (activeRole === 'publisher' || activeRole === 'admin_ceo');

  const handleFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    try {
      const uploaded: StoredFileRef[] = [];
      for (const file of Array.from(fileList)) {
        const ref = await uploadDeliverableFile(
          file,
          `pieces/${piece.id}`,
          currentUser?.fullName || 'Agency Creative'
        );
        uploaded.push(ref);
      }
      setStagedFiles((prev) => [...prev, ...uploaded]);
      showToast(`Attached ${uploaded.length} file(s) ready to submit`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'File upload failed.',
        'error'
      );
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSaveCopy = () => {
    updatePieceMeta(piece.id, {
      caption: captionDraft,
      hashtags: hashtagsDraft,
      creativeBrief: briefDraft,
    });
    setEditingCopy(false);
    showToast('Updated brief, caption & hashtags');
  };

  const handleSubmitDeliverable = (submitForReview: boolean) => {
    uploadPieceVersionAndSubmit(piece.id, stagedFiles, versionNotes, submitForReview);
    setStagedFiles([]);
    setVersionNotes('');
  };

  const handleSaveBoost = (e: React.FormEvent) => {
    e.preventDefault();
    recordBoostMetrics(piece.id, {
      boostSpend: Number(boostSpend) || 0,
      boostReach: Number(boostReach) || 0,
      boostImpressions: Number(boostImpressions) || 0,
      boostEngagements: Number(boostEngagements) || 0,
      boostClicks: Number(boostClicks) || 0,
      boostConversions: Number(boostConversions) || 0,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-4xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Top Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 bg-slate-50/70">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#0B3B70] bg-[#E8F0FA] px-2.5 py-0.5 rounded-full">
                {client?.name || 'Client'}
              </span>
              <span className="text-xs font-semibold text-slate-600">
                {piece.platform} · {FORMAT_META[piece.format].label}
              </span>
              <span className="text-xs text-slate-500">
                · Target post {formatShortDate(piece.scheduledPostDate)}
              </span>
              {piece.revisionCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                  <RotateCcw className="w-3 h-3" />
                  {piece.revisionCount} revision{piece.revisionCount > 1 ? 's' : ''}
                </span>
              )}
            </div>
            <h2 className="text-xl font-bold text-slate-900 mt-1.5">{piece.title}</h2>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <SlaBadge sla={sla} pastPostDate={pastPostDate} />
              <span className="text-xs text-slate-500 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                Held by <strong className="text-slate-700">{getRoleLabel(piece.holderRole)}</strong>
                {assignee ? ` (${assignee.fullName})` : ''}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
            aria-label="Close detail modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Stepper Bar */}
        <div className="px-6 py-3 border-b border-slate-100 bg-white overflow-x-auto">
          <div className="flex items-center gap-2 min-w-max">
            {ORDERED_STAGES.map((st, idx) => {
              const currentIdx = ORDERED_STAGES.indexOf(piece.stage);
              const isDone = idx < currentIdx || piece.stage === 'posted';
              const isCurrent = st === piece.stage;
              const stageLabel =
                st === 'produce'
                  ? FORMAT_META[piece.format].produceLabel
                  : PIECE_STAGE_META[st].label;

              return (
                <React.Fragment key={st}>
                  <div
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                      isCurrent
                        ? 'bg-[#0B3B70] text-white'
                        : isDone
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {isDone && !isCurrent && <CheckCircle2 className="w-3.5 h-3.5" />}
                    <span>{stageLabel}</span>
                  </div>
                  {idx < ORDERED_STAGES.length - 1 && (
                    <ArrowRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Column: Brief, Copy, Version Preview, Actions */}
            <div className="lg:col-span-7 space-y-5">
              {/* Locked Posting Pack when in Posting or Posted stage */}
              {(piece.stage === 'posting' || piece.stage === 'posted') ? (
                <PostingPackCard piece={piece} canPublish={canPublish} />
              ) : (
                <>
                  {/* Latest Uploaded Creative Preview */}
                  {latestVersion && latestVersion.files.length > 0 && (
                    <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
                      <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-800">
                          Latest Deliverable · Version {latestVersion.versionNumber}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          By {latestVersion.uploadedByName} · {formatDateTime(latestVersion.createdAt)}
                        </span>
                      </div>
                      <div className="bg-slate-900 p-4">
                        <FilePreviewThumbnail fileRef={latestVersion.files[0]} className="max-h-60 w-auto object-contain" />
                      </div>
                      {latestVersion.notes && (
                        <div className="px-4 py-2.5 text-xs text-slate-600 bg-slate-50 border-t border-slate-100">
                          <strong>Creative note:</strong> {latestVersion.notes}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Brief & Approved Copy Card */}
                  <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Brief, Caption &amp; Hashtags
                      </h3>
                      {canEditCopy && !editingCopy && (
                        <button
                          type="button"
                          onClick={() => setEditingCopy(true)}
                          className="text-xs font-semibold text-[#0B3B70] hover:underline"
                        >
                          Edit copy
                        </button>
                      )}
                    </div>

                    {editingCopy ? (
                      <div className="space-y-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Creative Brief
                          </label>
                          <textarea
                            rows={2}
                            value={briefDraft}
                            onChange={(e) => setBriefDraft(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Caption
                          </label>
                          <textarea
                            rows={3}
                            value={captionDraft}
                            onChange={(e) => setCaptionDraft(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Hashtags
                          </label>
                          <input
                            type="text"
                            value={hashtagsDraft}
                            onChange={(e) => setHashtagsDraft(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handleSaveCopy}
                            className="rounded-lg bg-[#0B3B70] px-3 py-1.5 text-xs font-semibold text-white"
                          >
                            Save changes
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingCopy(false)}
                            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2.5 text-xs">
                        <div>
                          <div className="font-semibold text-slate-700">Creative Brief</div>
                          <p className="text-slate-600 mt-0.5">{piece.creativeBrief || 'No creative brief notes.'}</p>
                        </div>
                        <div>
                          <div className="font-semibold text-slate-700">Caption</div>
                          <p className="text-slate-700 mt-0.5 whitespace-pre-wrap">{piece.caption || '—'}</p>
                        </div>
                        <div>
                          <div className="font-semibold text-slate-700">Hashtags</div>
                          <p className="text-[#0B3B70] font-medium mt-0.5">{piece.hashtags || '—'}</p>
                        </div>
                        {piece.boostPlanned && (
                          <div className="pt-1 text-slate-600">
                            <strong>Planned Boost:</strong>{' '}
                            {formatCurrency(piece.boostBudget, client?.currency || 'LKR')}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* Step 4: Upload & Submit Deliverable */}
              {piece.stage === 'produce' && (
                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                        <FileUp className="w-4 h-4 text-[#0B3B70]" />
                        Step 4 · Upload Creative Deliverable
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Upload final design, animation, or video files and pass the baton to Head of Creative.
                      </p>
                    </div>
                  </div>

                  <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-white px-4 py-5 cursor-pointer hover:border-[#0B3B70] transition-colors">
                    <FileUp className="w-6 h-6 text-[#0B3B70] mb-1.5" />
                    <span className="text-xs font-semibold text-slate-700">
                      {uploading ? 'Uploading files...' : 'Click to choose artwork, video, or PDF files'}
                    </span>
                    <span className="text-[11px] text-slate-400 mt-0.5">
                      PNG, JPG, SVG, MP4, MOV, PDF supported
                    </span>
                    <input
                      type="file"
                      multiple
                      disabled={!canUpload || uploading}
                      onChange={handleFileInput}
                      className="hidden"
                    />
                  </label>

                  {stagedFiles.length > 0 && (
                    <div className="space-y-1.5">
                      {stagedFiles.map((f) => (
                        <div
                          key={f.id}
                          className="flex items-center justify-between rounded-lg bg-white border border-slate-200 px-3 py-1.5 text-xs"
                        >
                          <span className="font-medium text-slate-800 truncate">{f.fileName}</span>
                          <span className="text-slate-400">{formatFileSize(f.fileSize)}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <input
                    type="text"
                    placeholder="Version notes (e.g. Exported 1080x1920 vertical cut with subtitles)"
                    value={versionNotes}
                    onChange={(e) => setVersionNotes(e.target.value)}
                    disabled={!canUpload}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!canUpload || stagedFiles.length === 0}
                      onClick={() => handleSubmitDeliverable(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B3B70] px-4 py-2 text-xs font-semibold text-white hover:bg-[#072950] disabled:opacity-40"
                    >
                      Upload &amp; Pass Baton to Creative Review
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={!canUpload || stagedFiles.length === 0}
                      onClick={() => handleSubmitDeliverable(false)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                    >
                      Save draft version
                    </button>
                  </div>
                </div>
              )}

              {/* Step 5: Sequential Approval Gates */}
              {(piece.stage === 'creative_review' ||
                piece.stage === 'am_review' ||
                piece.stage === 'client_approval') && (
                <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 space-y-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#0B3B70]">
                      Step 5 · {PIECE_STAGE_META[piece.stage].label}
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {piece.stage === 'client_approval'
                        ? 'Approving as Client locks the artwork, caption, and hashtags into the Publisher Posting pack.'
                        : 'Approve to pass the baton forward, or request a revision with clear notes.'}
                    </p>
                  </div>

                  <input
                    type="text"
                    placeholder="Optional approval note..."
                    value={approvalNote}
                    onChange={(e) => setApprovalNote(e.target.value)}
                    disabled={!canReviewGate}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!canReviewGate}
                      onClick={() => approvePieceStage(piece.id, approvalNote)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {piece.stage === 'client_approval'
                        ? 'Approve & Lock Posting Pack'
                        : 'Approve & Pass Baton'}
                    </button>

                    <button
                      type="button"
                      disabled={!canReviewGate}
                      onClick={() => setShowRevisionForm((s) => !s)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-[#D9232E] hover:bg-red-50 disabled:opacity-40"
                    >
                      <MessageSquareWarning className="w-3.5 h-3.5" />
                      Request revision
                    </button>

                    {piece.stage === 'client_approval' && isStaffAdminOrAm && client && (
                      <button
                        type="button"
                        onClick={() => setShowShareModal(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B3B70] px-3 py-2 text-xs font-semibold text-white hover:bg-[#072950]"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        Share with Client (WhatsApp / Link)
                      </button>
                    )}
                  </div>

                  {!canReviewGate && (
                    <p className="text-[11px] text-amber-700">
                      Held by <strong>{getRoleLabel(piece.holderRole)}</strong>. Switch your &quot;Working as&quot; role in the sidebar to act on this gate.
                    </p>
                  )}

                  {showRevisionForm && (
                    <div className="pt-2 border-t border-blue-200/70 space-y-2">
                      <textarea
                        rows={2}
                        placeholder="Describe exactly what needs changing..."
                        value={revisionNote}
                        onChange={(e) => setRevisionNote(e.target.value)}
                        className="w-full rounded-lg border border-red-300 bg-white px-3 py-2 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          requestPieceRevision(piece.id, revisionNote);
                          setRevisionNote('');
                          setShowRevisionForm(false);
                        }}
                        className="rounded-lg bg-[#D9232E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#B31923]"
                      >
                        Return to Creative Production
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Step 6/7: Boost Results Form when Posted */}
              {piece.stage === 'posted' && (
                <form
                  onSubmit={handleSaveBoost}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 text-[#0B3B70]" />
                      Step 6/7 · Boost &amp; Campaign Results
                    </h3>
                    <span className="text-[11px] text-slate-500">
                      Feeds Campaign reports
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {[
                      { label: `Spend (${client?.currency || 'LKR'})`, val: boostSpend, set: setBoostSpend },
                      { label: 'Reach', val: boostReach, set: setBoostReach },
                      { label: 'Impressions', val: boostImpressions, set: setBoostImpressions },
                      { label: 'Engagements', val: boostEngagements, set: setBoostEngagements },
                      { label: 'Link Clicks', val: boostClicks, set: setBoostClicks },
                      { label: 'Conversions / Leads', val: boostConversions, set: setBoostConversions },
                    ].map((field) => (
                      <div key={field.label}>
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          {field.label}
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={field.val}
                          onChange={(e) => field.set(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                  <button
                    type="submit"
                    className="rounded-lg bg-[#0B3B70] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#072950]"
                  >
                    Save boost results
                  </button>
                </form>
              )}
            </div>

            {/* Right Column: Versions + Audit Trail */}
            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5" />
                  Baton Audit Trail (Immutable)
                </h3>
                {pieceLogs.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Piece created on {formatDateTime(piece.createdAt)}. Waiting for first hand-off.
                  </p>
                ) : (
                  <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                    {pieceLogs.map((log) => (
                      <div
                        key={log.id}
                        className="relative pl-4 border-l-2 border-[#0B3B70]/30 pb-1 text-xs"
                      >
                        <span className="absolute -left-[5px] top-1 w-2 h-2 rounded-full bg-[#0B3B70]" />
                        <div className="font-semibold text-slate-900">{log.action}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {log.actorName} ({getRoleLabel(log.actorRole)}) · {formatDateTime(log.createdAt)}
                        </div>
                        {log.durationHours !== undefined && (
                          <div className="text-[11px] text-slate-500">
                            Stage duration: {log.durationHours}h
                          </div>
                        )}
                        {log.note && (
                          <p className="mt-1 text-slate-700 bg-slate-50 rounded p-2 border border-slate-100">
                            {log.note}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-2">
                <div className="font-bold text-slate-800">Version History ({piece.versions.length})</div>
                {piece.versions.length === 0 ? (
                  <p className="text-slate-500">No deliverable files uploaded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {[...piece.versions]
                      .sort((a, b) => b.versionNumber - a.versionNumber)
                      .map((v) => (
                        <div
                          key={v.id}
                          className="rounded-lg bg-white border border-slate-200 p-2.5"
                        >
                          <div className="flex items-center justify-between font-semibold text-slate-800">
                            <span>Version {v.versionNumber}</span>
                            <span className="text-[11px] font-normal text-slate-400">
                              {formatDateTime(v.createdAt)}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-600 mt-0.5">
                            {v.files.map((f) => f.fileName).join(', ')}
                          </div>
                          {v.notes && (
                            <div className="text-[11px] text-slate-500 mt-1">{v.notes}</div>
                          )}
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {showShareModal && client && (
        <ShareReviewLinkModal
          client={client}
          plan={linkedPlan}
          onClose={() => setShowShareModal(false)}
        />
      )}
    </div>
  );
};
