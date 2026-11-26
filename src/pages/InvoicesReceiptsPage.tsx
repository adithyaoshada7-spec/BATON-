import React, { useMemo, useState } from 'react';
import { CreditCard, Printer, Receipt as ReceiptIcon, X } from 'lucide-react';
import { PrintableDocPayload, PrintableDocumentModal } from '../components/PrintableDocument';
import { useBaton } from '../context/BatonContext';
import { formatCurrency, formatDateTime, formatShortDate } from '../lib/formatters';
import { Invoice, PaymentRecord } from '../types/baton';

export const InvoicesReceiptsPage: React.FC = () => {
  const { state, recordInvoicePayment } = useBaton();
  const [tab, setTab] = useState<'invoices' | 'receipts'>('invoices');
  const [clientFilter, setClientFilter] = useState('all');
  const [payingInvoice, setPayingInvoice] = useState<Invoice | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentRecord['paymentMethod']>('Bank Transfer');
  const [payRef, setPayRef] = useState('');
  const [printDoc, setPrintDoc] = useState<PrintableDocPayload | null>(null);

  const filteredInvoices = useMemo(
    () =>
      state.invoices.filter((i) => clientFilter === 'all' || i.clientId === clientFilter),
    [state.invoices, clientFilter]
  );

  const filteredReceipts = useMemo(
    () =>
      state.receipts.filter((r) => clientFilter === 'all' || r.clientId === clientFilter),
    [state.receipts, clientFilter]
  );

  const lkrTotals = useMemo(() => {
    const lkrInvs = state.invoices.filter((i) => i.currency === 'LKR');
    const billed = lkrInvs.reduce((s, i) => s + i.totalAmount, 0);
    const collected = lkrInvs.reduce((s, i) => s + i.amountPaid, 0);
    return { billed, collected, outstanding: Math.max(0, billed - collected) };
  }, [state.invoices]);

  const openPaymentModal = (inv: Invoice) => {
    const balance = Math.max(0, inv.totalAmount - inv.amountPaid);
    setPayingInvoice(inv);
    setPayAmount(String(balance));
    setPayRef('');
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingInvoice) return;
    const amt = Number(payAmount);
    if (!amt || amt <= 0) return;
    recordInvoicePayment({
      invoiceId: payingInvoice.id,
      amount: amt,
      paymentMethod: payMethod,
      reference: payRef,
    });
    setPayingInvoice(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Invoices &amp; receipts</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Invoices issue automatically at Greenlight. Recording any payment issues an official numbered receipt immediately.
          </p>
        </div>

        <select
          value={clientFilter}
          onChange={(e) => setClientFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
        >
          <option value="all">All Clients</option>
          {state.clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xl font-extrabold text-[#0B3B70]">
            {formatCurrency(lkrTotals.billed, 'LKR')}
          </div>
          <div className="text-xs text-slate-500 mt-1">Total Billed (LKR)</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xl font-extrabold text-emerald-700">
            {formatCurrency(lkrTotals.collected, 'LKR')}
          </div>
          <div className="text-xs text-slate-500 mt-1">Collected (LKR)</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xl font-extrabold text-[#D9232E]">
            {formatCurrency(lkrTotals.outstanding, 'LKR')}
          </div>
          <div className="text-xs text-slate-500 mt-1">Outstanding Balance</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xl font-extrabold text-slate-900">{state.receipts.length}</div>
          <div className="text-xs text-slate-500 mt-1">Auto-Issued Receipts</div>
        </div>
      </div>

      {/* Switcher */}
      <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
        <button
          type="button"
          onClick={() => setTab('invoices')}
          className={`rounded-md px-4 py-1.5 text-xs font-semibold ${
            tab === 'invoices' ? 'bg-[#0B3B70] text-white' : 'text-slate-600'
          }`}
        >
          Invoices ({filteredInvoices.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('receipts')}
          className={`rounded-md px-4 py-1.5 text-xs font-semibold ${
            tab === 'receipts' ? 'bg-[#0B3B70] text-white' : 'text-slate-600'
          }`}
        >
          Official Receipts ({filteredReceipts.length})
        </button>
      </div>

      {tab === 'invoices' ? (
        <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto shadow-sm">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-4">Invoice #</th>
                <th className="py-3 px-4">Client</th>
                <th className="py-3 px-4">Trigger</th>
                <th className="py-3 px-4">Due Date</th>
                <th className="py-3 px-4 text-right">Total</th>
                <th className="py-3 px-4 text-right">Balance</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredInvoices.map((inv) => {
                const client = state.clients.find((c) => c.id === inv.clientId);
                const balance = Math.max(0, inv.totalAmount - inv.amountPaid);
                const badgeStyle =
                  inv.status === 'paid'
                    ? 'bg-emerald-50 text-emerald-700'
                    : inv.status === 'partially_paid'
                    ? 'bg-amber-50 text-amber-800'
                    : 'bg-blue-50 text-[#0B3B70]';

                return (
                  <tr key={inv.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-bold text-slate-900">{inv.invoiceNumber}</td>
                    <td className="py-3 px-4 text-slate-700">{client?.name}</td>
                    <td className="py-3 px-4 text-slate-500">{inv.issuedTrigger}</td>
                    <td className="py-3 px-4 text-slate-600">{formatShortDate(inv.dueDate)}</td>
                    <td className="py-3 px-4 text-right font-semibold">
                      {formatCurrency(inv.totalAmount, inv.currency)}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-[#D9232E]">
                      {formatCurrency(balance, inv.currency)}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${badgeStyle}`}>
                        {inv.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      {balance > 0 && (
                        <button
                          type="button"
                          onClick={() => openPaymentModal(inv)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                        >
                          <CreditCard className="w-3 h-3" />
                          Record payment
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setPrintDoc({ kind: 'invoice', invoice: inv })}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Printer className="w-3 h-3" />
                        PDF
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto shadow-sm">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-4">Receipt #</th>
                <th className="py-3 px-4">Client</th>
                <th className="py-3 px-4">Invoice</th>
                <th className="py-3 px-4">Method &amp; Ref</th>
                <th className="py-3 px-4">Issued At</th>
                <th className="py-3 px-4 text-right">Amount Paid</th>
                <th className="py-3 px-4 text-right">Print / PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredReceipts.map((rcp) => {
                const client = state.clients.find((c) => c.id === rcp.clientId);
                const inv = state.invoices.find((i) => i.id === rcp.invoiceId);
                return (
                  <tr key={rcp.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-bold text-slate-900 flex items-center gap-1.5">
                      <ReceiptIcon className="w-3.5 h-3.5 text-emerald-600" />
                      {rcp.receiptNumber}
                    </td>
                    <td className="py-3 px-4 text-slate-700">{client?.name}</td>
                    <td className="py-3 px-4 text-[#0B3B70] font-semibold">
                      {inv?.invoiceNumber}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {rcp.paymentMethod} · {rcp.reference}
                    </td>
                    <td className="py-3 px-4 text-slate-500">{formatDateTime(rcp.issuedAt)}</td>
                    <td className="py-3 px-4 text-right font-bold text-emerald-700">
                      {formatCurrency(rcp.amount, rcp.currency)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setPrintDoc({ kind: 'receipt', receipt: rcp })}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Printer className="w-3 h-3" />
                        PDF
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Record Payment Modal */}
      {payingInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleRecordPayment}
            className="max-w-md w-full rounded-2xl bg-white p-6 space-y-4 shadow-xl text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">Record Payment</h2>
                <div className="text-slate-500">
                  {payingInvoice.invoiceNumber} · Auto-issues official receipt
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPayingInvoice(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Amount Received ({payingInvoice.currency})
              </label>
              <input
                type="number"
                required
                min={1}
                max={Math.max(1, payingInvoice.totalAmount - payingInvoice.amountPaid)}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-bold text-sm"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Payment Method</label>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as PaymentRecord['paymentMethod'])}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Card">Card</option>
                <option value="Cheque">Cheque</option>
                <option value="Online Gateway">Online Gateway</option>
                <option value="Cash">Cash</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Bank / Transaction Reference
              </label>
              <input
                type="text"
                placeholder="e.g. COMB-892012"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPayingInvoice(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 px-4 py-2 font-bold text-white hover:bg-emerald-700"
              >
                Save &amp; Auto-Issue Receipt
              </button>
            </div>
          </form>
        </div>
      )}

      {printDoc && (
        <PrintableDocumentModal doc={printDoc} onClose={() => setPrintDoc(null)} />
      )}
    </div>
  );
};
