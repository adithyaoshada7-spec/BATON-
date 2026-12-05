import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  KeyRound,
  MessageCircle,
  RefreshCw,
  X,
} from 'lucide-react';
import { useBaton } from '../context/BatonContext';
import { Client, ContentPlan } from '../types/baton';

interface ShareReviewLinkModalProps {
  client: Client;
  plan?: ContentPlan;
  onClose: () => void;
}

export const ShareReviewLinkModal: React.FC<ShareReviewLinkModalProps> = ({
  client,
  plan,
  onClose,
}) => {
  const { state, createOrGetReviewLink, regenerateReviewLinkPin, showToast } = useBaton();
  const [linkId] = useState<string>(() => {
    const created = createOrGetReviewLink(client.id, plan?.id);
    return created.id;
  });

  const link = state.reviewLinks.find((rl) => rl.id === linkId);
  const reviewUrl = link ? `${window.location.origin}/review/${link.token}` : '';
  const pendingPiecesCount = state.pieces.filter(
    (p) => p.clientId === client.id && p.stage === 'client_approval'
  ).length;

  const defaultMessage = useMemo(() => {
    const greetingName = client.primaryContactName?.trim() || 'there';
    const itemsList: string[] = [];
    if (plan && plan.stage !== 'greenlit') {
      itemsList.push(`• Monthly Plan for Greenlight: ${plan.title}`);
    }
    if (pendingPiecesCount > 0) {
      itemsList.push(
        `• Final Post${pendingPiecesCount > 1 ? 's' : ''} Awaiting Approval: ${pendingPiecesCount}`
      );
    }
    if (itemsList.length === 0) {
      itemsList.push(`• Your ${client.name} approval portal is ready for review.`);
    }

    const lines = [
      `Hi ${greetingName},`,
      '',
      `Here is your BATON review link for *${client.name}*:`,
      ...itemsList,
      '',
      `Review Link: ${reviewUrl}`,
      ...(link?.pinCode ? [`Access PIN: ${link.pinCode}`] : []),
      '',
      'Please review and approve directly in BATON.',
      '— Faith & Hope Team',
    ];
    return lines.join('\n');
  }, [client.name, client.primaryContactName, link?.pinCode, pendingPiecesCount, plan, reviewUrl]);

  const [messageDraft, setMessageDraft] = useState<string>(defaultMessage);
  const [customEdited, setCustomEdited] = useState(false);
  const [copiedType, setCopiedType] = useState<'url' | 'message' | null>(null);

  const activeMessage = customEdited ? messageDraft : defaultMessage;

  const cleanedWhatsAppDigits = (client.primaryContactPhone || '').replace(/\D/g, '');
  const whatsAppHref = cleanedWhatsAppDigits
    ? `https://wa.me/${cleanedWhatsAppDigits}?text=${encodeURIComponent(activeMessage)}`
    : `https://wa.me/?text=${encodeURIComponent(activeMessage)}`;

  const handleCopy = (text: string, type: 'url' | 'message') => {
    navigator.clipboard
      ?.writeText(text)
      .then(() => {
        setCopiedType(type);
        showToast(
          type === 'message'
            ? 'Copied WhatsApp message with link & PIN'
            : 'Copied client review link'
        );
        setTimeout(() => setCopiedType(null), 2000);
      })
      .catch(() => {
        showToast('Could not access clipboard — please copy manually.', 'error');
      });
  };

  if (!link) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden text-xs">
        <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/80 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#0B3B70]">
              External Client Review Link
            </div>
            <h2 className="text-base font-bold text-slate-900 mt-0.5">{client.name}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
            aria-label="Close share modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* URL & PIN */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Direct Review URL</label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={reviewUrl}
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-[11px] text-slate-700"
                />
                <button
                  type="button"
                  onClick={() => handleCopy(reviewUrl, 'url')}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100"
                >
                  {copiedType === 'url' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  Copy URL
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/80">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#0B3B70]" />
                <span className="font-semibold text-slate-700">4-Digit Client PIN:</span>
                <span className="rounded-md bg-[#0B3B70] px-2.5 py-0.5 font-mono text-sm font-extrabold tracking-widest text-white">
                  {link.pinCode || 'None'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  regenerateReviewLinkPin(link.id);
                  setCustomEdited(false);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-600 hover:bg-slate-100"
              >
                <RefreshCw className="w-3 h-3" />
                New PIN
              </button>
            </div>
          </div>

          {/* WhatsApp Message Builder */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-semibold text-slate-700">
                WhatsApp Message Template
              </label>
              {customEdited && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomEdited(false);
                    setMessageDraft(defaultMessage);
                  }}
                  className="text-[11px] font-semibold text-[#0B3B70] hover:underline"
                >
                  Reset template
                </button>
              )}
            </div>
            <textarea
              rows={9}
              value={activeMessage}
              onChange={(e) => {
                setCustomEdited(true);
                setMessageDraft(e.target.value);
              }}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-xs leading-relaxed text-slate-800 focus:border-[#0B3B70] focus:outline-none focus:ring-1 focus:ring-[#0B3B70]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <a
              href={`/review/${link.token}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 font-semibold text-[#0B3B70] hover:bg-slate-50"
            >
              Preview Portal
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopy(activeMessage, 'message')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B3B70] px-3.5 py-2 font-bold text-white hover:bg-[#072950]"
              >
                {copiedType === 'message' ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                Copy WhatsApp Message
              </button>
              <a
                href={whatsAppHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 font-bold text-white hover:bg-emerald-700"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Open WhatsApp
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
