import { createSeedData } from '../data/seedData';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  BatonDatabaseState,
  Client,
  ContentFormat,
  ContentPlan,
  Invoice,
  InvoiceLineItem,
  AgencySettings,
} from '../types/baton';

const STORAGE_KEY = 'baton_fh_state_v1';
const SESSION_KEY = 'baton_fh_session_v1';

export interface StoredSession {
  userId: string;
  activeRole: string;
}

export function loadLocalState(): BatonDatabaseState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as BatonDatabaseState;
      if (parsed && Array.isArray(parsed.clients) && Array.isArray(parsed.pieces)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to clean seed if storage corrupted
  }
  const seeded = createSeedData();
  saveLocalState(seeded);
  return seeded;
}

export function saveLocalState(state: BatonDatabaseState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function resetLocalState(): BatonDatabaseState {
  const fresh = createSeedData();
  saveLocalState(fresh);
  return fresh;
}

export function loadLocalSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredSession;
  } catch {
    return null;
  }
}

export function saveLocalSession(session: StoredSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(SESSION_KEY);
    } else {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore
  }
}

/**
 * Optional Supabase hydration / sync adapter.
 * When Supabase is configured and tables contain data, pulls remote rows;
 * otherwise keeps local seeded workspace active so nothing blocks testing.
 */
export async function syncWithSupabaseIfAvailable(): Promise<{
  connected: boolean;
  remoteRecordsFound: boolean;
}> {
  if (!isSupabaseConfigured || !supabase) {
    return { connected: false, remoteRecordsFound: false };
  }
  try {
    const { data, error } = await supabase.from('clients').select('id').limit(1);
    if (error) {
      return { connected: false, remoteRecordsFound: false };
    }
    return { connected: true, remoteRecordsFound: Boolean(data && data.length > 0) };
  } catch {
    return { connected: false, remoteRecordsFound: false };
  }
}

export function addDaysToDate(isoDate: string, days: number): string {
  const dt = new Date(`${isoDate}T00:00:00`);
  dt.setDate(dt.getDate() + days);
  return dt.toISOString().slice(0, 10);
}

/**
 * Computes line items, SSCL, VAT, and total for a Greenlit Content Plan
 * according to the client's billing model (retainer / itemized / hybrid) and tax toggles.
 */
export function buildInvoiceFromPlan(
  plan: ContentPlan,
  client: Client,
  settings: AgencySettings,
  existingInvoicesCount: number,
  nowDate: Date
): Invoice {
  const lineItems: InvoiceLineItem[] = [];

  if (client.billingModel === 'retainer' || client.billingModel === 'hybrid') {
    if (client.monthlyRetainer > 0) {
      lineItems.push({
        id: crypto.randomUUID(),
        description: `Monthly Agency Retainer (${plan.title})`,
        category: 'retainer',
        quantity: 1,
        unitPrice: client.monthlyRetainer,
        total: client.monthlyRetainer,
      });
    }
  }

  if (client.billingModel === 'itemized' || client.billingModel === 'hybrid') {
    if (client.billingModel === 'itemized') {
      const countsByFormat = new Map<ContentFormat, number>();
      for (const item of plan.items) {
        countsByFormat.set(item.format, (countsByFormat.get(item.format) || 0) + 1);
      }
      countsByFormat.forEach((qty, format) => {
        const unitPrice = client.itemizedRates[format] || 0;
        if (unitPrice > 0) {
          lineItems.push({
            id: crypto.randomUUID(),
            description: `${format.replace('_', ' ').toUpperCase()} Deliverables (${plan.monthKey})`,
            category: 'deliverable',
            quantity: qty,
            unitPrice,
            total: qty * unitPrice,
          });
        }
      });
    }
  }

  const boostTotal = plan.items.reduce(
    (sum, item) => sum + (item.boostPlanned ? Number(item.boostBudget || 0) : 0),
    0
  );
  if (boostTotal > 0) {
    lineItems.push({
      id: crypto.randomUUID(),
      description: `Planned Paid Media / Ad Boost Pool (${plan.monthKey})`,
      category: 'boost',
      quantity: 1,
      unitPrice: boostTotal,
      total: boostTotal,
    });
  }

  // Fallback safeguard if a plan has no retainer and no priced items
  if (lineItems.length === 0) {
    const fallbackRate = client.itemizedRates.static || 15000;
    const qty = Math.max(1, plan.items.length);
    lineItems.push({
      id: crypto.randomUUID(),
      description: `Content Production Deliverables (${plan.title})`,
      category: 'deliverable',
      quantity: qty,
      unitPrice: fallbackRate,
      total: qty * fallbackRate,
    });
  }

  const subtotal = lineItems.reduce((s, li) => s + li.total, 0);
  const ssclAmount = client.applySscl
    ? Math.round((subtotal * settings.defaultSsclPercent) / 100)
    : 0;
  const vatBase = subtotal + ssclAmount;
  const vatAmount = client.applyVat
    ? Math.round((vatBase * settings.defaultVatPercent) / 100)
    : 0;
  const totalAmount = subtotal + ssclAmount + vatAmount;

  const issueDate = nowDate.toISOString().slice(0, 10);
  const dueDate = addDaysToDate(issueDate, client.paymentTermsDays || 14);
  const seq = 1041 + existingInvoicesCount;

  return {
    id: crypto.randomUUID(),
    invoiceNumber: `INV-${nowDate.getFullYear()}-${seq}`,
    clientId: client.id,
    planId: plan.id,
    currency: client.currency,
    issueDate,
    dueDate,
    subtotal,
    ssclAmount,
    vatAmount,
    totalAmount,
    amountPaid: 0,
    status: 'issued',
    lineItems,
    notes: `Automatically issued upon Client Greenlight of "${plan.title}".`,
    issuedTrigger: `Greenlight · ${plan.monthKey}`,
    createdAt: nowDate.toISOString(),
  };
}
