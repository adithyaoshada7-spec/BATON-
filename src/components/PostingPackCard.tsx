import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  FileImage,
  Lock,
} from 'lucide-react';
import { useBaton } from '../context/BatonContext';
import {
  downloadFilesAsPack,
  downloadSingleFile,
  resolveFilePreviewUrl,
} from '../lib/fileStorage';
import { formatDateTime, formatFileSize } from '../lib/formatters';
import { ContentPiece, StoredFileRef } from '../types/baton';

interface PostingPackCardProps {
  piece: ContentPiece;
  canPublish: boolean;
}

export const FilePreviewThumbnail: React.FC<{ fileRef: StoredFileRef; className?: string }> = ({
  fileRef,
  className = 'w-full max-h-72 object-contain',
}) => {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    resolveFilePreviewUrl(fileRef).then((url) => {
      if (active) setPreviewUrl(url);
    });
    return () => {
      active = false;
    };
  }, [fileRef]);

  const isVideo = fileRef.mimeType.startsWith('video/');
  const isImage =
    fileRef.mimeType.startsWith('image/') ||
    /\.(svg|png|jpe?g|webp|gif)$/i.test(fileRef.fileName);

  if (!previewUrl) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-slate-400">
        <FileImage className="w-8 h-8 mb-1.5" />
        <span className="text-xs">{fileRef.fileName}</span>
      </div>
    );
  }

  if (isVideo) {
    return (
      <video
        controls
        src={previewUrl}
        className={`rounded-lg bg-black mx-auto ${className}`}
      />
    );
  }

  if (isImage) {
    return (
      <img
        src={previewUrl}
        alt={fileRef.fileName}
        className={`rounded-lg mx-auto ${className}`}
      />
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-8 px-4 bg-white rounded-lg border border-slate-200 text-slate-600">
      <FileImage className="w-8 h-8 text-[#0B3B70] mb-2" />
      <div className="text-xs font-semibold">{fileRef.fileName}</div>
      <div className="text-[11px] text-slate-400 mt-0.5">{formatFileSize(fileRef.fileSize)}</div>
    </div>
  );
};

export const PostingPackCard: React.FC<PostingPackCardProps> = ({ piece, canPublish }) => {
  const { markPieceAsPosted, showToast } = useBaton();
  const [copied, setCopied] = useState(false);
  const [showEarlier, setShowEarlier] = useState(false);
  const [livePostLink, setLivePostLink] = useState(piece.livePostLink || '');
  const [postedAtInput, setPostedAtInput] = useState(() => {
    if (piece.postedAt) return piece.postedAt.slice(0, 16);
    const d = new Date();
    const offset = d.getTimezoneOffset();
    const local = new Date(d.getTime() - offset * 60_000);
    return local.toISOString().slice(0, 16);
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const locked = piece.lockedPostingPack;
  const latestVersion = [...piece.versions].sort(
    (a, b) => b.versionNumber - a.versionNumber
  )[0];

  const displayVersionNumber = locked?.versionNumber ?? latestVersion?.versionNumber ?? 1;
  const displayFiles = locked?.files ?? latestVersion?.files ?? [];
  const displayCaption = locked?.caption ?? piece.caption;
  const displayHashtags = locked?.hashtags ?? piece.hashtags;

  const earlierFilesCount = piece.versions
    .filter((v) => v.versionNumber < displayVersionNumber)
    .reduce((sum, v) => sum + v.files.length, 0);

  const handleCopyCaptionAndHashtags = async () => {
    const fullCopy = `${displayCaption}\n\n${displayHashtags}`.trim();
    try {
      await navigator.clipboard.writeText(fullCopy);
      setCopied(true);
      showToast('Copied approved caption + hashtags!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Copy failed — please copy manually from the caption box.', 'error');
    }
  };

  const handleMarkPosted = () => {
    setErrorMsg(null);
    const iso = postedAtInput ? new Date(postedAtInput).toISOString() : new Date().toISOString();
    const res = markPieceAsPosted(piece.id, livePostLink, iso);
    if (!res.ok) {
      setErrorMsg(res.error || 'Could not mark as posted');
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      {/* Header matching Page 2 screenshot */}
      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-slate-900">Posting pack</span>
          <span className="text-xs font-medium text-slate-500">
            version {displayVersionNumber}
          </span>
          {locked && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
              <Lock className="w-3 h-3" />
              Approved &amp; locked
            </span>
          )}
        </div>
        {locked && (
          <span className="text-[11px] text-slate-400">
            Approved by {locked.approvedByName}
          </span>
        )}
      </div>

      {/* Artwork Preview Stage */}
      {displayFiles.length > 0 && (
        <div className="bg-[#18181B] p-4 flex items-center justify-center">
          <FilePreviewThumbnail fileRef={displayFiles[0]} className="max-h-64 w-auto object-contain" />
        </div>
      )}

      {/* Action Bar: Everything you need to post */}
      <div className="p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-bold text-slate-900">Everything you need to post</div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={displayFiles.length === 0}
              onClick={() =>
                downloadFilesAsPack(displayFiles, `${piece.title}-v${displayVersionNumber}`)
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B3B70] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#072950] disabled:opacity-40 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Download all files
            </button>
            <button
              type="button"
              onClick={handleCopyCaptionAndHashtags}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy caption + hashtags
                </>
              )}
            </button>
          </div>
        </div>

        {/* File Rows */}
        <div className="space-y-2">
          {displayFiles.map((fileRef) => (
            <div
              key={fileRef.id}
              className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 bg-slate-50/50"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <FileImage className="w-4 h-4 text-[#0B3B70] shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-800 truncate">
                    {fileRef.fileName}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {formatFileSize(fileRef.fileSize)} · {formatDateTime(fileRef.uploadedAt)}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => downloadSingleFile(fileRef)}
                className="p-1.5 rounded hover:bg-slate-200/70 text-slate-600"
                title="Download file"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        {/* Locked Caption + Hashtags */}
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1.5">
          <div className="font-semibold text-slate-700">Approved caption</div>
          <p className="text-slate-700 whitespace-pre-wrap leading-relaxed">{displayCaption}</p>
          {displayHashtags && (
            <p className="text-[#0B3B70] font-medium">{displayHashtags}</p>
          )}
        </div>

        {/* Earlier Versions Accordion */}
        {earlierFilesCount > 0 && (
          <div>
            <button
              type="button"
              onClick={() => setShowEarlier((s) => !s)}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              {showEarlier ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
              Earlier versions ({earlierFilesCount} file{earlierFilesCount === 1 ? '' : 's'})
            </button>
            {showEarlier && (
              <div className="mt-2 space-y-1.5 pl-4 border-l-2 border-slate-200">
                {piece.versions
                  .filter((v) => v.versionNumber < displayVersionNumber)
                  .map((v) => (
                    <div key={v.id} className="text-xs text-slate-600 flex items-center justify-between py-1">
                      <span>
                        <span className="font-semibold">v{v.versionNumber}</span> ·{' '}
                        {v.files.map((f) => f.fileName).join(', ')} ({v.notes})
                      </span>
                      {v.files[0] && (
                        <button
                          type="button"
                          onClick={() => downloadSingleFile(v.files[0])}
                          className="text-[#0B3B70] hover:underline text-[11px] font-medium"
                        >
                          Download
                        </button>
                      )}
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}

        {/* Publishing Fields matching Page 2 bottom */}
        {piece.stage === 'posted' ? (
          <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 space-y-1.5">
            <div className="text-xs font-bold text-emerald-800 flex items-center justify-between">
              <span>Published Live</span>
              <span>{formatDateTime(piece.postedAt)}</span>
            </div>
            {piece.livePostLink && (
              <a
                href={piece.livePostLink}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#0B3B70] hover:underline break-all"
              >
                {piece.livePostLink}
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
            )}
          </div>
        ) : (
          <div className="pt-2 border-t border-slate-100 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Live post link
                </label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={livePostLink}
                  onChange={(e) => setLivePostLink(e.target.value)}
                  disabled={!canPublish}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-800 focus:border-[#0B3B70] focus:outline-none focus:ring-1 focus:ring-[#0B3B70] disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Posted at
                </label>
                <input
                  type="datetime-local"
                  value={postedAtInput}
                  onChange={(e) => setPostedAtInput(e.target.value)}
                  disabled={!canPublish}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-800 focus:border-[#0B3B70] focus:outline-none focus:ring-1 focus:ring-[#0B3B70] disabled:bg-slate-100"
                />
              </div>
            </div>

            {errorMsg && (
              <div className="text-xs font-medium text-[#D9232E] bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {errorMsg}
              </div>
            )}

            <button
              type="button"
              disabled={!canPublish}
              onClick={handleMarkPosted}
              className="inline-flex items-center justify-center rounded-lg bg-[#D9232E] px-4 py-2 text-xs font-bold text-white hover:bg-[#B31923] disabled:opacity-40 transition-colors shadow-sm"
            >
              Mark as posted
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
