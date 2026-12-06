import React from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Briefcase,
  CalendarClock,
  CheckSquare,
  FileText,
  Layers,
  LogOut,
  Receipt,
  RefreshCw,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { useBaton } from '../context/BatonContext';
import { computeSlaStatus, isPastPostDate } from '../lib/sla';
import { AppPage, getRoleLabel, RoleId } from '../types/baton';
import { BatonLogo } from './BrandLogos';

interface SidebarProps {
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: AppPage; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'today', label: 'Today', icon: CheckSquare },
  { id: 'pipeline', label: 'Content pipeline', icon: Layers },
  { id: 'plans', label: 'Content plans', icon: CalendarClock },
  { id: 'clients', label: 'Clients', icon: Briefcase },
  { id: 'invoices', label: 'Invoices & receipts', icon: Receipt },
  { id: 'efficiency', label: 'Efficiency', icon: Activity },
  { id: 'reports', label: 'Campaign reports', icon: BarChart3 },
  { id: 'reminders', label: 'Daily reminders', icon: Bell },
  { id: 'team', label: 'Team & access', icon: Users },
  { id: 'setup', label: 'Agency setup', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  currentPage,
  onNavigate,
  mobileOpen,
  onCloseMobile,
}) => {
  const {
    state,
    now,
    currentUser,
    activeRole,
    supabaseStatus,
    syncing,
    refreshFromCloud,
    switchActiveRole,
    signOut,
  } = useBaton();

  // Badge count on Today = items over limit or past post date (matching brochure red count pill)
  const attentionCount = state.pieces.filter((p) => {
    if (p.stage === 'posted') return false;
    const sla = computeSlaStatus(p.stageEnteredAt, p.stage, state.agencySettings, now);
    const past = isPastPostDate(p.scheduledPostDate, p.stage, now);
    return sla.level === 'over_limit' || sla.level === 'warning' || past;
  }).length;

  const pendingApprovalsCount = state.profiles.filter(
    (p) => p.approvalStatus === 'pending'
  ).length;

  const sidebarContent = (
    <div className="flex flex-col h-full w-[240px] bg-white border-r border-slate-200 select-none">
      {/* Top Brand Header */}
      <div className="px-4 pt-4 pb-3 border-b border-slate-100 flex items-start justify-between">
        <div>
          <BatonLogo variant="dark" compact />
          <div className="mt-1 text-[11px] leading-tight text-slate-500">
            Client content approval &amp; deployment ·{' '}
            <span className="font-semibold text-slate-700">{state.agencySettings.agencyName}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1 rounded text-slate-400 hover:text-slate-600"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Exact 10 Navigation Items */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = currentPage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] font-medium transition-colors ${
                isActive
                  ? 'bg-[#E8F0FA] text-[#0B3B70] font-semibold'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className={`w-4 h-4 ${isActive ? 'text-[#0B3B70]' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </span>
              {item.id === 'today' && attentionCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold bg-[#D9232E] text-white">
                  {attentionCount}
                </span>
              )}
              {item.id === 'team' && pendingApprovalsCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold bg-amber-500 text-white">
                  {pendingApprovalsCount}
                </span>
              )}
            </button>
          );
        })}

        <div className="pt-3 mt-3 border-t border-slate-100 px-2">
          <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-2.5">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#D9232E]">
              <FileText className="w-3 h-3" />
              The One Rule
            </div>
            <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
              If it didn&apos;t happen in BATON, it didn&apos;t happen.
            </p>
          </div>
        </div>
      </nav>

      {/* Bottom User & WORKING AS Role Switcher */}
      <div className="p-3 border-t border-slate-200 bg-slate-50/70">
        <div className="text-[13px] font-semibold text-slate-900 truncate">
          {currentUser?.fullName || 'Faith & Hope User'}
        </div>
        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-1.5 mb-1">
          Working as
        </div>
        <select
          aria-label="Working as role"
          value={activeRole}
          onChange={(e) => switchActiveRole(e.target.value as RoleId)}
          className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 shadow-sm focus:border-[#0B3B70] focus:outline-none focus:ring-1 focus:ring-[#0B3B70]"
        >
          {(currentUser?.roles && currentUser.roles.length > 0
            ? currentUser.roles
            : (['admin_ceo'] as RoleId[])
          ).map((r) => (
            <option key={r} value={r}>
              {getRoleLabel(r)}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={signOut}
          className="mt-2.5 w-full flex items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign out
        </button>

        {supabaseStatus.configured && (
          <button
            type="button"
            disabled={syncing}
            onClick={() => refreshFromCloud()}
            className="mt-1.5 w-full flex items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-[#0B3B70] hover:bg-slate-100 disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing cloud...' : 'Sync live data'}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0">{sidebarContent}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
