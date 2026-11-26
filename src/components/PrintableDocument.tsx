import React from 'react';
import { Printer, X } from 'lucide-react';
import { useBaton } from '../context/BatonContext';
import { formatCurrency, formatDateTime, formatShortDate, getMonthLabel } from '../lib/formatters';
import { CampaignReport, Invoice, Receipt } from '../types/baton';
import { FaithAndHopeBadge } from './BrandLogos';

export type PrintableDocPayload =
  | { kind: 'invoice'; invoice: Invoice }
  | { kind: 'receipt'; receipt: Receipt }
  | { kind: 'report'; report: CampaignReport };

interface PrintableDocumentModalProps {
  doc: PrintableDocPayload;
  onClose: () => void;
}

export const PrintableDocumentModal: React.FC<PrintableDocumentModalProps> = ({
  doc,
  onClose,
}) => {
  const { state } = useBaton();
  const settings = state.agencySettings;

  const clientId =
    doc.kind === 'invoice'
      ? doc.invoice.clientId
      : doc.kind === 'receipt'
      ? doc.receipt.clientId
      : doc.report.clientId;
  const client = state.clients.find((c) => c.id === clientId);

  const relatedInvoice =
    doc.kind === 'receipt'
      ? state.invoices.find((i) => i.id === doc.receipt.invoiceId)
      : undefined;

  const reportPieces =
    doc.kind === 'report'
      ? state.pieces.filter(
          (p) =>
            p.clientId === doc.report.clientId &&
            p.stage === 'posted' &&
            (p.scheduledPostDate.startsWith(doc.report.monthKey) ||
              (p.postedAt && p.postedAt.startsWith(doc.report.monthKey)))
        )
      : [];

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 overflow-y-auto p-4 sm:p-8 print-only-container">
      <div className="max-w-3xl mx-auto">
        {/* Toolbar hidden when printing */}
        <div className="no-print flex items-center justify-between bg-[#0B3B70] text-white px-5 py-3 rounded-t-xl">
          <span className="text-sm font-semibold">
            {doc.kind === 'invoice'
              ? `Tax Invoice · ${doc.invoice.invoiceNumber}`
              : doc.kind === 'receipt'
              ? `Official Payment Receipt · ${doc.receipt.receiptNumber}`
              : `Campaign Report · ${getMonthLabel(doc.report.monthKey)}`}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D9232E] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#B31923]"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10"
              aria-label="Close document preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable A4 Sheet */}
        <div className="bg-white p-8 sm:p-10 shadow-xl rounded-b-xl print:shadow-none print:rounded-none space-y-6 text-slate-900">
          {/* Agency Letterhead */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#0B3B70] pb-6">
            <div>
              <FaithAndHopeBadge variant="dark" />
              <div className="mt-3 text-xs text-slate-500 space-y-0.5">
                <div>{settings.address}</div>
                <div>
                  {settings.email} · {settings.phone}
                </div>
                <div>Tax / VAT Reg: {settings.taxRegNo}</div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-2xl font-extrabold tracking-tight text-[#0B3B70] uppercase">
                {doc.kind === 'invoice'
                  ? 'Tax Invoice'
                  : doc.kind === 'receipt'
                  ? 'Official Receipt'
                  : 'Campaign Report'}
              </div>
              <div className="text-sm font-bold text-slate-700 mt-1">
                {doc.kind === 'invoice'
                  ? doc.invoice.invoiceNumber
                  : doc.kind === 'receipt'
                  ? doc.receipt.receiptNumber
                  : getMonthLabel(doc.report.monthKey)}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Issued via BATON · Faith &amp; Hope
              </div>
            </div>
          </div>

          {/* Client & Meta Info */}
          <div className="grid grid-cols-2 gap-6 text-xs">
            <div className="rounded-lg bg-slate-50 p-4 border border-slate-200">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Billed / Prepared For
              </div>
              <div className="text-sm font-bold text-slate-900 mt-1">{client?.name}</div>
              <div className="text-slate-600 mt-0.5">{client?.primaryContactName}</div>
              <div className="text-slate-500">{client?.primaryContactEmail}</div>
              <div className="text-slate-500">{client?.primaryContactPhone}</div>
            </div>

            <div className="rounded-lg bg-slate-50 p-4 border border-slate-200 space-y-1.5">
              {doc.kind === 'invoice' && (
                <>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Issue Date:</span>
                    <span className="font-semibold">{formatShortDate(doc.invoice.issueDate)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Due Date:</span>
                    <span className="font-semibold">{formatShortDate(doc.invoice.dueDate)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Trigger:</span>
                    <span className="font-semibold text-[#0B3B70]">{doc.invoice.issuedTrigger}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Status:</span>
                    <span className="font-bold uppercase">{doc.invoice.status.replace('_', ' ')}</span>
                  </div>
                </>
              )}

              {doc.kind === 'receipt' && (
                <>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Receipt Date:</span>
                    <span className="font-semibold">{formatDateTime(doc.receipt.issuedAt)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Against Invoice:</span>
                    <span className="font-semibold text-[#0B3B70]">
                      {relatedInvoice?.invoiceNumber || doc.receipt.invoiceId}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Method:</span>
                    <span className="font-semibold">{doc.receipt.paymentMethod}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Reference:</span>
                    <span className="font-semibold">{doc.receipt.reference}</span>
                  </div>
                </>
              )}

              {doc.kind === 'report' && (
                <>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Period:</span>
                    <span className="font-semibold">{getMonthLabel(doc.report.monthKey)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Compiled By:</span>
                    <span className="font-semibold">{doc.report.createdByName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">On-Schedule Delivery:</span>
                    <span className="font-bold text-emerald-700">{doc.report.onSchedulePercent}%</span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* INVOICE BODY */}
          {doc.kind === 'invoice' && (
            <>
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-[#0B3B70] text-white text-left">
                    <th className="py-2.5 px-3 rounded-tl-lg">Description</th>
                    <th className="py-2.5 px-3 text-right">Qty</th>
                    <th className="py-2.5 px-3 text-right">Unit Price</th>
                    <th className="py-2.5 px-3 text-right rounded-tr-lg">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 border border-slate-200">
                  {doc.invoice.lineItems.map((li) => (
                    <tr key={li.id}>
                      <td className="py-2.5 px-3 font-medium text-slate-800">{li.description}</td>
                      <td className="py-2.5 px-3 text-right text-slate-600">{li.quantity}</td>
                      <td className="py-2.5 px-3 text-right text-slate-600">
                        {formatCurrency(li.unitPrice, doc.invoice.currency)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold">
                        {formatCurrency(li.total, doc.invoice.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="flex flex-col sm:flex-row justify-between gap-6 pt-2">
                <div className="text-xs text-slate-600 space-y-1 max-w-sm">
                  <div className="font-bold text-slate-800">Bank Remittance Details</div>
                  <div>Bank: {settings.bankName}</div>
                  <div>Branch: {settings.bankBranch}</div>
                  <div>Account Name: {settings.bankAccountName}</div>
                  <div>Account No: {settings.bankAccountNumber}</div>
                </div>

                <div className="w-full sm:w-64 space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span>{formatCurrency(doc.invoice.subtotal, doc.invoice.currency)}</span>
                  </div>
                  {doc.invoice.ssclAmount > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>SSCL ({settings.defaultSsclPercent}%)</span>
                      <span>{formatCurrency(doc.invoice.ssclAmount, doc.invoice.currency)}</span>
                    </div>
                  )}
                  {doc.invoice.vatAmount > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>VAT ({settings.defaultVatPercent}%)</span>
                      <span>{formatCurrency(doc.invoice.vatAmount, doc.invoice.currency)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-bold text-sm text-[#0B3B70] border-t border-slate-300 pt-2">
                    <span>Total Amount</span>
                    <span>{formatCurrency(doc.invoice.totalAmount, doc.invoice.currency)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Amount Paid</span>
                    <span>{formatCurrency(doc.invoice.amountPaid, doc.invoice.currency)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-[#D9232E] border-t border-slate-200 pt-1.5">
                    <span>Balance Due</span>
                    <span>
                      {formatCurrency(
                        Math.max(0, doc.invoice.totalAmount - doc.invoice.amountPaid),
                        doc.invoice.currency
                      )}
                    </span>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* RECEIPT BODY */}
          {doc.kind === 'receipt' && (
            <div className="rounded-xl border-2 border-emerald-200 bg-emerald-50/40 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                    Payment Confirmed
                  </div>
                  <div className="text-3xl font-extrabold text-slate-900 mt-1">
                    {formatCurrency(doc.receipt.amount, doc.receipt.currency)}
                  </div>
                </div>
                <div className="rounded-full border-2 border-emerald-600 px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                  PAID RECEIPT
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 pt-3 border-t border-emerald-200 text-xs">
                <div>
                  <span className="text-slate-500">Remaining Invoice Balance:</span>{' '}
                  <strong className="text-slate-900">
                    {formatCurrency(doc.receipt.balanceAfter, doc.receipt.currency)}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Issued By:</span>{' '}
                  <strong className="text-slate-900">{doc.receipt.issuedByName}</strong>
                </div>
              </div>
            </div>
          )}

          {/* REPORT BODY */}
          {doc.kind === 'report' && (
            <div className="space-y-5">
              <div className="rounded-lg bg-[#E8F0FA]/50 border border-blue-200 p-4 text-xs leading-relaxed text-slate-700">
                <div className="font-bold text-[#0B3B70] mb-1">Executive Summary</div>
                {doc.report.executiveSummary}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                {[
                  { label: 'Posted / Planned', value: `${doc.report.postedCount} / ${doc.report.plannedCount}` },
                  { label: 'On-Schedule Rate', value: `${doc.report.onSchedulePercent}%` },
                  { label: 'Total Reach', value: doc.report.totalReach.toLocaleString() },
                  { label: 'Engagements', value: doc.report.totalEngagements.toLocaleString() },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-lg border border-slate-200 p-3">
                    <div className="text-lg font-extrabold text-[#0B3B70]">{stat.value}</div>
                    <div className="text-[11px] text-slate-500">{stat.label}</div>
                  </div>
                ))}
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Published Deliverables &amp; Live Links ({reportPieces.length})
                </h4>
                <table className="w-full text-xs border-collapse border border-slate-200">
                  <thead>
                    <tr className="bg-slate-100 text-left">
                      <th className="py-2 px-3">Deliverable</th>
                      <th className="py-2 px-3">Platform</th>
                      <th className="py-2 px-3">Posted Date</th>
                      <th className="py-2 px-3 text-right">Boost Spend</th>
                      <th className="py-2 px-3 text-right">Reach</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {reportPieces.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2 px-3 font-medium">
                          <div>{p.title}</div>
                          {p.livePostLink && (
                            <div className="text-[10px] text-[#0B3B70] truncate max-w-[220px]">
                              {p.livePostLink}
                            </div>
                          )}
                        </td>
                        <td className="py-2 px-3 text-slate-600">{p.platform}</td>
                        <td className="py-2 px-3 text-slate-600">
                          {p.postedAt ? formatShortDate(p.postedAt) : '—'}
                        </td>
                        <td className="py-2 px-3 text-right">
                          {formatCurrency(p.boostSpend || 0, client?.currency || 'LKR')}
                        </td>
                        <td className="py-2 px-3 text-right">
                          {(p.boostReach || 0).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="pt-6 border-t border-slate-200 text-center text-[11px] text-slate-400">
            Generated by BATON — Faith &amp; Hope Digital Marketing Agency · Every hand-off verified.
          </div>
        </div>
      </div>
    </div>
  );
};
