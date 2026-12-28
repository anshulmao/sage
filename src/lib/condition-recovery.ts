// Estimated typical recovery windows in days for common conditions.
// 0 = chronic / ongoing (no fixed end date — fall back to next review or 90d window).
const RECOVERY_DAYS: Record<string, number> = {
  acl_tear: 270,
  acl_reconstruction: 270,
  meniscus_tear: 90,
  rotator_cuff_tear: 180,
  rotator_cuff_repair: 180,
  hip_replacement: 180,
  knee_replacement: 120,
  fracture: 60,
  broken_bone: 60,
  concussion: 30,
  ankle_sprain: 42,
  back_strain: 42,
  tendonitis: 56,
  post_surgery: 90,
  surgery_recovery: 90,
};

export function estimatedRecoveryDays(conditionType: string): number {
  const key = (conditionType ?? "").toLowerCase().replace(/\s+/g, "_");
  if (RECOVERY_DAYS[key] != null) return RECOVERY_DAYS[key];
  // Heuristic substring match
  for (const k of Object.keys(RECOVERY_DAYS)) {
    if (key.includes(k) || k.includes(key)) return RECOVERY_DAYS[k];
  }
  return 0; // chronic
}

export type TimelineRange = {
  start: number; // ms
  end: number;   // ms
  isChronic: boolean;
  totalDays: number;
};

export function buildTimelineRange(
  conditionType: string,
  diagnosisDate: string | null,
  nextDate: string | null,
  lastVisitDate: string | null,
): TimelineRange {
  const now = Date.now();
  const start = diagnosisDate ? new Date(diagnosisDate).getTime() : now - 1000 * 60 * 60 * 24 * 30;
  const recoveryDays = estimatedRecoveryDays(conditionType);
  const isChronic = recoveryDays === 0;
  let end: number;
  if (!isChronic) {
    end = start + recoveryDays * 86400000;
  } else if (nextDate) {
    end = new Date(nextDate).getTime();
  } else if (lastVisitDate) {
    end = new Date(lastVisitDate).getTime() + 86400000 * 90;
  } else {
    end = now + 86400000 * 90;
  }
  if (end <= start) end = start + 86400000 * 90;
  return { start, end, isChronic, totalDays: Math.round((end - start) / 86400000) };
}

export function positionPct(range: TimelineRange, dateMs: number): number {
  const pct = ((dateMs - range.start) / (range.end - range.start)) * 100;
  return Math.max(0, Math.min(100, pct));
}

export function formatRecoveryLabel(conditionType: string): string {
  const d = estimatedRecoveryDays(conditionType);
  if (d === 0) return "Ongoing";
  if (d >= 30) {
    const months = Math.round(d / 30);
    return `${months}-month recovery`;
  }
  return `${d}-day recovery`;
}