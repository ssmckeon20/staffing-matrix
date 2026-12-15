import type { PayDifferential, ShiftAssignment } from "./types";
import { shiftDuration } from "./helpers";

// Overlap check for two [start, end) time ranges given as "HH:MM". An
// overnight frame (end <= start) matches any shift that starts before the
// frame's end OR ends after the frame's start.
export function shiftOverlapsFrame(
  shiftStart: string,
  shiftEnd: string,
  frameStart: string,
  frameEnd: string
): boolean {
  const s = shiftStart.slice(0, 5);
  const e = shiftEnd.slice(0, 5);
  const fS = frameStart.slice(0, 5);
  const fE = frameEnd.slice(0, 5);
  const overnight = fE <= fS;
  if (overnight) {
    return s < fE || e > fS;
  }
  return s < fE && e > fS;
}

export function differentialMatchesShift(
  diff: PayDifferential,
  assignment: ShiftAssignment
): boolean {
  if (!diff.enabled) return false;
  if (diff.trigger_type === "holiday") {
    return !!diff.holiday_date && assignment.assignment_date === diff.holiday_date;
  }
  if (!assignment.shift_start || !assignment.shift_end) return false;
  if (diff.trigger_type === "shift") {
    return !!diff.start_time && !!diff.end_time &&
      shiftOverlapsFrame(assignment.shift_start, assignment.shift_end, diff.start_time, diff.end_time);
  }
  if (diff.trigger_type === "day") {
    const dow = new Date(assignment.assignment_date + "T00:00:00").getDay();
    return Array.isArray(diff.days_of_week) && diff.days_of_week.includes(dow);
  }
  return false;
}

// The single best-matching enabled differential for a shift, or null.
// Shifts already carrying a manual "Premium Pay" rate are skipped so the
// one-off premium takes precedence over automatic differentials.
export function matchingDifferential(
  diffs: PayDifferential[],
  assignment: ShiftAssignment
): PayDifferential | null {
  if (assignment.status !== "Scheduled" && assignment.status !== "Premium Pay") return null;
  if (assignment.status === "Premium Pay" && assignment.premium_pay_type) return null;
  const matches = diffs.filter((d) => differentialMatchesShift(d, assignment));
  if (matches.length === 0) return null;
  const priority: Record<string, number> = { holiday: 0, shift: 1, day: 2 };
  return matches.sort((a, b) => priority[a.trigger_type] - priority[b.trigger_type])[0];
}

export function differentialHourlyRate(
  diff: PayDifferential,
  baseRate: number
): number {
  if (diff.amount_type === "rate_plus_percent") {
    return Math.round(baseRate * (1 + diff.amount / 100) * 100) / 100;
  }
  return baseRate + diff.amount;
}

export function differentialLabel(diff: PayDifferential): string {
  if (diff.trigger_type === "holiday") return "Holiday";
  if (diff.trigger_type === "shift") {
    return `Shift ${diff.start_time?.slice(0, 5) ?? ""}–${diff.end_time?.slice(0, 5) ?? ""}`;
  }
  const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const days = (diff.days_of_week ?? []).map((d) => names[d] ?? "").filter(Boolean);
  return days.length ? days.join(", ") : "By day";
}

export function shiftPaidHours(assignment: ShiftAssignment, defaultBreakHours: number): number {
  if (!assignment.shift_start || !assignment.shift_end) return 0;
  const dur = shiftDuration(assignment.shift_start, assignment.shift_end);
  const breakMins = assignment.shift_override_break != null ? assignment.shift_override_break : defaultBreakHours;
  return Math.max(0, dur - breakMins);
}
