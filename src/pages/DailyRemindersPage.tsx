import React, { useMemo, useState } from 'react';
import { Bell, Mail, Send } from 'lucide-react';
import { SlaBadge } from '../components/SlaBadge';
import { useBaton } from '../context/BatonContext';
import { formatDateTime } from '../lib/formatters';
import { computeSlaStatus, isPastPostDate } from '../lib/sla';
import { ContentPiece, getRoleLabel } from '../types/baton';

interface DailyRemindersPageProps {
  onSelectPiece: (piece: ContentPiece) => void;
}

export const DailyRemindersPage: React.FC<DailyRemindersPageProps> = ({ onSelectPiece }) => {
  const { state, now, sendReminder } = useBaton();
  const [channel, setChannel] = useState<'in_app' | 'email'>(
    state.agencySettings.emailAlertsEnabled ? 'email' : 'in_app'
  );

  const urgentPieces = useMemo(() => {
    return state.pieces
      .filter((p) => p.stage !== 'posted')
      .map((piece) => {
        const sla = computeSlaStatus(piece.stageEnteredAt, piece.stage, state.agencySettings, now);
        const past = isPastPostDate(piece.scheduledPostDate, piece.stage, now);
        return { piece, sla, past };
      })
      .filter(({ sla, past }) => sla.level !== 'on_time' || past);
  }, [state.pieces, state.agencySettings, now]);

  const pendingPlans = state.plans.filter((p) => p.stage === 'client_greenlight');
  const unpaidInvoices = state.invoices.filter((i) => i.totalAmount - i.amountPaid > 0);

  const handleSendPieceReminder = (piece: ContentPiece) => {
    const client = state.clients.find((c) => c.id === piece.clientId);
    const holder = state.profiles.find((u) => u.id === piece.assigneeId);
    sendReminder({
      recipientEmail: holder?.email || client?.primaryContactEmail || 'team@faithandhope.lk',
      recipientName: holder?.fullName || getRoleLabel(piece.holderRole),
      recipientRole: piece.holderRole,
      subject: `BATON Daily Reminder: "${piece.title}" (${client?.name})`,
      summary: `Holding in ${piece.stage.replace('_', ' ')} for ${piece.platform} (target post ${piece.scheduledPostDate}).`,
      channel,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Daily reminders</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Automated morning digest of SLA breaches, 70% warnings, pending client greenlights, and unpaid invoices.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-500 font-medium">Dispatch via:</span>
          <select
            value={channel}
            onChange={(e) => setChannel(e.target.value as 'in_app' | 'email')}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold"
          >
            <option value="in_app">In-App BATON Alert</option>
            <option value="email">Email Webhook + In-App</option>
          </select>
        </div>
      </div>

      {/* Urgent Pieces Digest */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <Bell className="w-4 h-4 text-[#D9232E]" />
            Action Required Today ({urgentPieces.length})
          </h2>
        </div>

        <div className="divide-y divide-slate-100">
          {urgentPieces.map(({ piece, sla, past }) => {
            const client = state.clients.find((c) => c.id === piece.clientId);
            const assignee = state.profiles.find((u) => u.id === piece.assigneeId);
            return (
              <div
                key={piece.id}
                className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4"
              >
                <button
                  type="button"
                  onClick={() => onSelectPiece(piece)}
                  className="text-left space-y-1"
                >
                  <div className="text-xs font-bold text-slate-900 hover:text-[#0B3B70]">
                    {piece.title} · <span className="font-normal text-slate-500">{client?.name}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <SlaBadge sla={sla} pastPostDate={past} />
                    <span className="text-[11px] text-slate-500">
                      Baton with {getRoleLabel(piece.holderRole)}
                      {assignee ? ` (${assignee.fullName})` : ''}
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleSendPieceReminder(piece)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B3B70] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#072950]"
                >
                  <Send className="w-3.5 h-3.5" />
                  Send reminder
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Pending Greenlights & Invoices */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">
            Awaiting Client Greenlight ({pendingPlans.length})
          </h3>
          {pendingPlans.map((plan) => {
            const client = state.clients.find((c) => c.id === plan.clientId);
            return (
              <div
                key={plan.id}
                className="rounded-lg border border-slate-200 p-3 flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-bold text-slate-900">{plan.title}</div>
                  <div className="text-slate-500">{client?.name}</div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    sendReminder({
                      recipientEmail: client?.primaryContactEmail || '',
                      recipientName: client?.primaryContactName || 'Client',
                      recipientRole: 'client',
                      subject: `Reminder: Greenlight "${plan.title}"`,
                      summary: `Please review and greenlight your monthly plan in BATON so Faith & Hope can begin production.`,
                      channel,
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 font-semibold text-[#0B3B70] hover:bg-slate-50"
                >
                  <Mail className="w-3 h-3" /> Nudge Client
                </button>
              </div>
            );
          })}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">
            Open Invoice Balances ({unpaidInvoices.length})
          </h3>
          {unpaidInvoices.map((inv) => {
            const client = state.clients.find((c) => c.id === inv.clientId);
            return (
              <div
                key={inv.id}
                className="rounded-lg border border-slate-200 p-3 flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-bold text-slate-900">{inv.invoiceNumber}</div>
                  <div className="text-slate-500">
                    {client?.name} · Due {inv.dueDate}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    sendReminder({
                      recipientEmail: client?.primaryContactEmail || '',
                      recipientName: client?.primaryContactName || 'Client',
                      recipientRole: 'client',
                      subject: `Payment Reminder: ${inv.invoiceNumber}`,
                      summary: `Friendly reminder regarding open invoice ${inv.invoiceNumber}.`,
                      channel,
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 font-semibold text-[#0B3B70] hover:bg-slate-50"
                >
                  <Mail className="w-3 h-3" /> Send Follow-up
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Sent Reminders Log */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <h3 className="text-sm font-bold text-slate-900">
          Dispatched Reminders Log ({state.reminders.length})
        </h3>
        <div className="space-y-2 text-xs">
          {state.reminders.map((rem) => (
            <div
              key={rem.id}
              className="rounded-lg bg-slate-50 border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2"
            >
              <div>
                <div className="font-bold text-slate-900">{rem.subject}</div>
                <div className="text-slate-600 mt-0.5">
                  To: {rem.recipientName} ({rem.recipientEmail}) · {rem.summary}
                </div>
              </div>
              <div className="text-right text-[11px] text-slate-500">
                <div className="font-semibold text-emerald-700">{rem.deliveryStatus}</div>
                <div>{formatDateTime(rem.createdAt)}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
