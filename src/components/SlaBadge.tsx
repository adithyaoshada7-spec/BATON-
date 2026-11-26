import React from 'react';
import { SlaResult } from '../lib/sla';

interface SlaBadgeProps {
  sla: SlaResult;
  pastPostDate?: boolean;
  compact?: boolean;
}

export const SlaDot: React.FC<{ level: SlaResult['level'] }> = ({ level }) => {
  const color =
    level === 'over_limit'
      ? 'bg-[#D9232E]'
      : level === 'warning'
      ? 'bg-amber-500'
      : 'bg-emerald-500';
  return <span className={`inline-block w-2.5 h-2.5 rounded-full shrink-0 ${color}`} />;
};

export const SlaBadge: React.FC<SlaBadgeProps> = ({ sla, pastPostDate, compact }) => {
  const pillStyle =
    sla.level === 'over_limit'
      ? 'bg-red-50 text-[#D9232E] border-red-200'
      : sla.level === 'warning'
      ? 'bg-amber-50 text-amber-800 border-amber-200'
      : 'bg-emerald-50 text-emerald-700 border-emerald-200';

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${pillStyle}`}
      >
        <SlaDot level={sla.level} />
        {compact
          ? sla.level === 'over_limit'
            ? 'Over limit'
            : sla.level === 'warning'
            ? `${sla.percentUsed}% used`
            : 'On time'
          : sla.label}
      </span>
      {pastPostDate && (
        <span className="inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-semibold bg-red-50 text-[#D9232E] border border-red-200">
          past post date
        </span>
      )}
    </div>
  );
};
