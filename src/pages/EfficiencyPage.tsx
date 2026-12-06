import React, { useMemo } from 'react';
import { Activity, Clock, RotateCcw } from 'lucide-react';
import { useBaton } from '../context/BatonContext';
import { computeElapsedHours, computeSlaStatus, getStageLimitHours } from '../lib/sla';
import { getRoleLabel, PIECE_STAGE_META, PieceStage } from '../types/baton';

const ACTIVE_STAGES: PieceStage[] = [
  'produce',
  'creative_review',
  'am_review',
  'client_approval',
  'posting',
];

export const EfficiencyPage: React.FC = () => {
  const { state, now } = useBaton();

  const stageMetrics = useMemo(() => {
    return ACTIVE_STAGES.map((stage) => {
      const limit = getStageLimitHours(stage, state.agencySettings);
      const currentInStage = state.pieces.filter((p) => p.stage === stage);
      const currentHours = currentInStage.map((p) =>
        computeElapsedHours(p.stageEnteredAt, now, state.agencySettings)
      );
      const loggedHours = state.logs
        .filter((l) => l.fromStage === stage && typeof l.durationHours === 'number')
        .map((l) => l.durationHours as number);
      const allHours = [...currentHours, ...loggedHours];
      const avgHours =
        allHours.length > 0
          ? Math.round((allHours.reduce((a, b) => a + b, 0) / allHours.length) * 10) / 10
          : 0;
      const overLimitCount = currentInStage.filter(
        (p) => computeSlaStatus(p.stageEnteredAt, p.stage, state.agencySettings, now).level === 'over_limit'
      ).length;
      return {
        stage,
        label: PIECE_STAGE_META[stage].label,
        limit,
        avgHours,
        activeCount: currentInStage.length,
        overLimitCount,
      };
    });
  }, [state.pieces, state.logs, state.agencySettings, now]);

  const totalRevisions = state.pieces.reduce((s, p) => s + p.revisionCount, 0);
  const posted = state.pieces.filter((p) => p.stage === 'posted');
  const onSchedulePct =
    posted.length > 0
      ? Math.round((posted.filter((p) => p.postedOnSchedule !== false).length / posted.length) * 100)
      : 100;

  const teamStats = useMemo(() => {
    return state.profiles
      .filter((u) => u.approvalStatus === 'approved' && !u.roles.every((r) => r === 'client'))
      .map((user) => {
        const holding = state.pieces.filter(
          (p) => p.stage !== 'posted' && p.assigneeId === user.id
        );
        const overdue = holding.filter(
          (p) =>
            computeSlaStatus(p.stageEnteredAt, p.stage, state.agencySettings, now).level ===
            'over_limit'
        ).length;
        const completedHandoffs = state.logs.filter((l) => l.actorId === user.id).length;
        return {
          user,
          holdingCount: holding.length,
          overdueCount: overdue,
          completedHandoffs,
        };
      })
      .sort((a, b) => b.holdingCount - a.holdingCount || b.completedHandoffs - a.completedHandoffs);
  }, [state.profiles, state.pieces, state.logs, state.agencySettings, now]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Efficiency</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Spot stage bottlenecks, revision bounce rates, and turnaround vs SLA limits across Faith &amp; Hope.
        </p>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-2xl font-extrabold text-emerald-700">{onSchedulePct}%</div>
          <div className="text-xs text-slate-500 mt-1">Posted On Schedule</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-2xl font-extrabold text-[#0B3B70]">{totalRevisions}</div>
          <div className="text-xs text-slate-500 mt-1">Revision Bounces</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-2xl font-extrabold text-slate-900">{state.logs.length}</div>
          <div className="text-xs text-slate-500 mt-1">Verified Hand-offs Logged</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-2xl font-extrabold text-slate-900">
            {state.agencySettings.slaWarningThresholdPercent}%
          </div>
          <div className="text-xs text-slate-500 mt-1">SLA Warning Trigger</div>
        </div>
      </div>

      {/* Stage Turnaround vs SLA Chart */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-[#0B3B70]" />
            Average Hold Duration vs SLA Limit (by Stage)
          </h2>
        </div>

        <div className="space-y-3">
          {stageMetrics.map((m) => {
            const pct = Math.min(100, Math.round((m.avgHours / Math.max(1, m.limit)) * 100));
            const over = m.avgHours > m.limit;
            return (
              <div key={m.stage} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800">
                    {m.label} ({m.activeCount} active)
                  </span>
                  <span className={over ? 'font-bold text-[#D9232E]' : 'text-slate-600'}>
                    Avg {m.avgHours}h / {m.limit}h limit
                    {m.overLimitCount > 0 ? ` · ${m.overLimitCount} overdue now` : ''}
                  </span>
                </div>
                <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${over ? 'bg-[#D9232E]' : 'bg-[#0B3B70]'}`}
                    style={{ width: `${Math.max(6, pct)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Team Load & Hand-off Breakdown */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto shadow-sm">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <Activity className="w-4 h-4 text-[#0B3B70]" />
            Team Baton Load &amp; Hand-offs
          </h2>
          <span className="text-[11px] text-slate-400 flex items-center gap-1">
            <RotateCcw className="w-3 h-3" /> Live SLA snapshot
          </span>
        </div>
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider">
            <tr>
              <th className="py-3 px-4">Team Member</th>
              <th className="py-3 px-4">Primary Role</th>
              <th className="py-3 px-4 text-right">Holding Now</th>
              <th className="py-3 px-4 text-right">Overdue Now</th>
              <th className="py-3 px-4 text-right">Hand-offs Logged</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {teamStats.map((row) => (
              <tr key={row.user.id}>
                <td className="py-3 px-4 font-bold text-slate-900">{row.user.fullName}</td>
                <td className="py-3 px-4 text-slate-600">{getRoleLabel(row.user.roles[0])}</td>
                <td className="py-3 px-4 text-right font-semibold">{row.holdingCount}</td>
                <td
                  className={`py-3 px-4 text-right font-bold ${
                    row.overdueCount > 0 ? 'text-[#D9232E]' : 'text-emerald-700'
                  }`}
                >
                  {row.overdueCount}
                </td>
                <td className="py-3 px-4 text-right text-slate-700">{row.completedHandoffs}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
