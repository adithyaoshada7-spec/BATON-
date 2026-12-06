import React, { useMemo } from 'react';
import { ArrowRight, CheckCircle2, Clock } from 'lucide-react';
import { SlaDot } from '../components/SlaBadge';
import { useBaton } from '../context/BatonContext';
import { formatFullBannerDate, getGreeting } from '../lib/formatters';
import { computeSlaStatus, isPastPostDate } from '../lib/sla';
import {
  AppPage,
  ContentPiece,
  FORMAT_META,
  getRoleLabel,
  PIECE_STAGE_META,
  ROLE_ORDER_FOR_CHART,
} from '../types/baton';

interface TodayPageProps {
  onSelectPiece: (piece: ContentPiece) => void;
  onNavigate: (page: AppPage) => void;
}

export const TodayPage: React.FC<TodayPageProps> = ({ onSelectPiece, onNavigate }) => {
  const { state, now, currentUser, activeRole } = useBaton();
  const firstName = (currentUser?.fullName || 'Chatura').split(' ')[0];

  const currentMonthKey = now.toISOString().slice(0, 7);

  const inProgressPieces = useMemo(
    () => state.pieces.filter((p) => p.stage !== 'posted'),
    [state.pieces]
  );

  const overLimitNowCount = useMemo(
    () =>
      inProgressPieces.filter(
        (p) => computeSlaStatus(p.stageEnteredAt, p.stage, state.agencySettings, now).level === 'over_limit'
      ).length,
    [inProgressPieces, state.agencySettings, now]
  );

  const postedThisMonth = useMemo(
    () =>
      state.pieces.filter(
        (p) => p.stage === 'posted' && p.postedAt && p.postedAt.startsWith(currentMonthKey)
      ),
    [state.pieces, currentMonthKey]
  );

  const postedOnSchedulePct = useMemo(() => {
    if (postedThisMonth.length === 0) return 100;
    const onSched = postedThisMonth.filter((p) => p.postedOnSchedule !== false).length;
    return Math.round((onSched / postedThisMonth.length) * 100);
  }, [postedThisMonth]);

  // "Who's holding the baton" counts per role
  const roleDistribution = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of inProgressPieces) {
      counts.set(p.holderRole, (counts.get(p.holderRole) || 0) + 1);
    }
    const rows = ROLE_ORDER_FOR_CHART.map((roleId) => ({
      roleId,
      label: getRoleLabel(roleId),
      count: counts.get(roleId) || 0,
    })).filter((r) => r.count > 0);

    rows.sort((a, b) => b.count - a.count);
    const maxCount = Math.max(1, ...rows.map((r) => r.count));
    return { rows, maxCount };
  }, [inProgressPieces]);

  // "Needs attention" items: over limit, >=70% warning, or past post date
  const needsAttentionItems = useMemo(() => {
    return inProgressPieces
      .map((piece) => {
        const sla = computeSlaStatus(piece.stageEnteredAt, piece.stage, state.agencySettings, now);
        const past = isPastPostDate(piece.scheduledPostDate, piece.stage, now);
        return { piece, sla, past };
      })
      .filter(({ sla, past }) => sla.level !== 'on_time' || past)
      .sort((a, b) => {
        const rank = (lvl: string) => (lvl === 'over_limit' ? 0 : lvl === 'warning' ? 1 : 2);
        return rank(a.sla.level) - rank(b.sla.level) || b.sla.percentUsed - a.sla.percentUsed;
      });
  }, [inProgressPieces, state.agencySettings, now]);

  // "Waiting on you" items for the current active role / user
  const waitingOnYou = useMemo(() => {
    if (activeRole === 'admin_ceo') {
      return inProgressPieces.slice(0, 4);
    }
    return inProgressPieces.filter(
      (p) => p.holderRole === activeRole || p.assigneeId === currentUser?.id
    );
  }, [inProgressPieces, activeRole, currentUser]);

  const stageLabelForPiece = (piece: ContentPiece) => {
    if (piece.stage === 'produce') {
      return FORMAT_META[piece.format].produceLabel;
    }
    return PIECE_STAGE_META[piece.stage].label;
  };

  return (
    <div className="space-y-6">
      {/* Greeting Banner matching Page 1 screenshot */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            {getGreeting(now)}, {firstName}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {formatFullBannerDate(now)} · {getRoleLabel(activeRole)}
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <SlaDot level="on_time" /> On time
          </span>
          <span className="inline-flex items-center gap-1.5">
            <SlaDot level="warning" /> {state.agencySettings.slaWarningThresholdPercent}% of limit used
          </span>
          <span className="inline-flex items-center gap-1.5">
            <SlaDot level="over_limit" /> Over the limit
          </span>
        </div>
      </div>

      {/* 4 Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-2xl font-extrabold text-slate-900">{inProgressPieces.length}</div>
          <div className="text-xs text-slate-500 mt-1">Pieces in progress</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div
            className={`text-2xl font-extrabold ${
              overLimitNowCount > 0 ? 'text-[#D9232E]' : 'text-slate-900'
            }`}
          >
            {overLimitNowCount}
          </div>
          <div className="text-xs text-slate-500 mt-1">Over time limit now</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-2xl font-extrabold text-slate-900">{postedThisMonth.length}</div>
          <div className="text-xs text-slate-500 mt-1">Posted this month</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-2xl font-extrabold text-emerald-700">{postedOnSchedulePct}%</div>
          <div className="text-xs text-slate-500 mt-1">Posted on schedule</div>
        </div>
      </div>

      {/* Who's holding the baton (Horizontal Navy Bar Chart) */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-bold text-slate-900">Who&apos;s holding the baton</h2>
          <button
            type="button"
            onClick={() => onNavigate('pipeline')}
            className="text-xs font-semibold text-[#0B3B70] hover:underline"
          >
            View full pipeline →
          </button>
        </div>

        <div className="space-y-2.5">
          {roleDistribution.rows.map((row) => {
            const widthPct = Math.max(12, Math.round((row.count / roleDistribution.maxCount) * 100));
            return (
              <div key={row.roleId} className="grid grid-cols-12 items-center gap-3">
                <div className="col-span-4 sm:col-span-3 text-xs font-medium text-slate-600 truncate">
                  {row.label}
                </div>
                <div className="col-span-7 sm:col-span-8">
                  <div className="h-3.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#0B3B70] transition-all duration-300"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
                <div className="col-span-1 text-right text-xs font-bold text-slate-700">
                  {row.count}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Needs attention list matching Page 1 screenshot */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">
            Needs attention ({needsAttentionItems.length})
          </h2>
          <span className="text-[11px] text-slate-400">Click any piece to act &amp; pass baton</span>
        </div>

        {needsAttentionItems.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
            <CheckCircle2 className="w-7 h-7 text-emerald-500" />
            All active pieces are within SLA limits and on schedule!
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {needsAttentionItems.map(({ piece, sla, past }) => {
              const client = state.clients.find((c) => c.id === piece.clientId);
              const assignee = state.profiles.find((u) => u.id === piece.assigneeId);
              const showPerson = piece.stage === 'produce' && assignee;

              return (
                <button
                  key={piece.id}
                  type="button"
                  onClick={() => onSelectPiece(piece)}
                  className="w-full px-5 py-3.5 text-left hover:bg-slate-50 transition-colors flex items-start justify-between gap-4"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="mt-1.5">
                      <SlaDot level={sla.level} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">{piece.title}</span>
                        <span className="text-xs text-slate-500">{client?.name}</span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span>
                          {stageLabelForPiece(piece)} · {piece.platform} · post{' '}
                          {piece.scheduledPostDate}
                          {showPerson ? ` · ${assignee.fullName}` : ''}
                        </span>
                        {past && (
                          <span className="inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-semibold bg-red-50 text-[#D9232E]">
                            past post date
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-right hidden sm:block">
                    <span
                      className={`text-[11px] font-semibold ${
                        sla.level === 'over_limit'
                          ? 'text-[#D9232E]'
                          : sla.level === 'warning'
                          ? 'text-amber-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      {sla.label}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Waiting on You (Role-aware queue) */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {activeRole === 'admin_ceo'
                ? `Active Hand-off Queue (${waitingOnYou.length} spotlighted)`
                : `Waiting on ${getRoleLabel(activeRole)} (${waitingOnYou.length})`}
            </h2>
            <p className="text-[11px] text-slate-500">
              Finish, click once, and the baton moves cleanly to the next person.
            </p>
          </div>
        </div>

        {waitingOnYou.length === 0 ? (
          <div className="p-6 text-xs text-slate-500">
            Nothing currently waiting in the {getRoleLabel(activeRole)} queue.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {waitingOnYou.map((piece) => {
              const client = state.clients.find((c) => c.id === piece.clientId);
              const sla = computeSlaStatus(piece.stageEnteredAt, piece.stage, state.agencySettings, now);
              return (
                <div
                  key={piece.id}
                  className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50"
                >
                  <div className="flex items-center gap-3">
                    <SlaDot level={sla.level} />
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        {piece.title}{' '}
                        <span className="font-normal text-slate-500">· {client?.name}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                        <span>{stageLabelForPiece(piece)}</span>
                        <span>·</span>
                        <span>{piece.platform}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {sla.label}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectPiece(piece)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B3B70] hover:bg-[#E8F0FA] transition-colors"
                  >
                    Open &amp; Pass Baton
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
