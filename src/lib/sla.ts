import { AgencySettings, PieceStage } from '../types/baton';

export type SlaLevel = 'on_time' | 'warning' | 'over_limit';

export interface SlaResult {
  elapsedHours: number;
  limitHours: number;
  percentUsed: number;
  level: SlaLevel;
  label: string;
}

/**
 * Computes elapsed hours between start and end timestamps, respecting
 * either 24/7 time or configured working hours & working days.
 */
export function computeElapsedHours(
  startIso: string,
  endDate: Date,
  settings: AgencySettings
): number {
  const start = new Date(startIso);
  if (Number.isNaN(start.getTime()) || endDate <= start) return 0;

  if (!settings.workingHoursOnly) {
    return (endDate.getTime() - start.getTime()) / (1000 * 60 * 60);
  }

  const startHr = settings.workdayStartHour;
  const endHr = settings.workdayEndHour;
  if (endHr <= startHr) {
    return (endDate.getTime() - start.getTime()) / (1000 * 60 * 60);
  }

  // Step day-by-day to sum intersecting working-hour windows accurately and swiftly
  let totalMs = 0;
  const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const endDay = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());

  while (cursor <= endDay) {
    if (settings.workingDays.includes(cursor.getDay())) {
      const workStart = new Date(
        cursor.getFullYear(),
        cursor.getMonth(),
        cursor.getDate(),
        startHr,
        0,
        0,
        0
      );
      const workEnd = new Date(
        cursor.getFullYear(),
        cursor.getMonth(),
        cursor.getDate(),
        endHr,
        0,
        0,
        0
      );
      const sliceStart = Math.max(start.getTime(), workStart.getTime());
      const sliceEnd = Math.min(endDate.getTime(), workEnd.getTime());
      if (sliceEnd > sliceStart) {
        totalMs += sliceEnd - sliceStart;
      }
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  return totalMs / (1000 * 60 * 60);
}

export function getStageLimitHours(stage: PieceStage, settings: AgencySettings): number {
  switch (stage) {
    case 'produce':
      return settings.stageSlaHours.produce;
    case 'creative_review':
      return settings.stageSlaHours.creative_review;
    case 'am_review':
      return settings.stageSlaHours.am_review;
    case 'client_approval':
      return settings.stageSlaHours.client_approval;
    case 'posting':
      return settings.stageSlaHours.posting;
    case 'posted':
    default:
      return 0;
  }
}

export function computeSlaStatus(
  stageEnteredAt: string,
  stage: PieceStage,
  settings: AgencySettings,
  now: Date
): SlaResult {
  if (stage === 'posted') {
    return {
      elapsedHours: 0,
      limitHours: 0,
      percentUsed: 0,
      level: 'on_time',
      label: 'Completed',
    };
  }

  const limitHours = Math.max(1, getStageLimitHours(stage, settings));
  const elapsedHours = computeElapsedHours(stageEnteredAt, now, settings);
  const percentUsed = Math.round((elapsedHours / limitHours) * 100);

  let level: SlaLevel = 'on_time';
  if (percentUsed >= 100) {
    level = 'over_limit';
  } else if (percentUsed >= settings.slaWarningThresholdPercent) {
    level = 'warning';
  }

  let label = 'On time';
  if (level === 'over_limit') {
    const overHrs = Math.max(1, Math.round(elapsedHours - limitHours));
    label = `Over limit by ${overHrs}h`;
  } else if (level === 'warning') {
    const leftHrs = Math.max(1, Math.round(limitHours - elapsedHours));
    label = `${percentUsed}% used · ${leftHrs}h left`;
  } else {
    const leftHrs = Math.max(1, Math.round(limitHours - elapsedHours));
    label = `${leftHrs}h left of ${limitHours}h`;
  }

  return {
    elapsedHours: Math.round(elapsedHours * 10) / 10,
    limitHours,
    percentUsed,
    level,
    label,
  };
}

export function toDateOnlyString(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isPastPostDate(
  scheduledPostDate: string,
  stage: PieceStage,
  now: Date
): boolean {
  if (stage === 'posted' || !scheduledPostDate) return false;
  return scheduledPostDate < toDateOnlyString(now);
}
