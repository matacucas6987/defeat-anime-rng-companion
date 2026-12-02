export function formatCompact(value: number): string {
  if (!Number.isFinite(value) || value === 0) return '0';
  const abs = Math.abs(value);
  if (abs >= 1e15) return `${(value / 1e15).toFixed(2)}Qa`;
  if (abs >= 1e12) return `${(value / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${(value / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${(value / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${(value / 1e3).toFixed(1)}K`;
  return Math.round(value).toLocaleString('es-ES');
}

export function formatPercent(value: number, decimals = 1): string {
  return `${(value * 100).toFixed(decimals)}%`;
}

export function formatDropRate(pct: number): string {
  if (pct >= 10) return `${pct.toFixed(1)}%`;
  if (pct >= 1) return `${pct.toFixed(2)}%`;
  return `${pct.toFixed(2)}%`;
}

export function calcCumulativeRng(dropRatePct: number, runs: number): number {
  const p = Math.min(Math.max(dropRatePct / 100, 0), 1);
  if (runs <= 0 || p <= 0) return 0;
  if (p >= 1) return 1;
  return 1 - Math.pow(1 - p, runs);
}

export function runsForTargetChance(dropRatePct: number, targetProb: number): number {
  const p = Math.min(Math.max(dropRatePct / 100, 0), 1);
  if (p <= 0) return Infinity;
  if (p >= 1) return 1;
  return Math.ceil(Math.log(1 - targetProb) / Math.log(1 - p));
}

export function getNextSpawnCountdown(minutesSchedule: number[], now = new Date()): {
  nextMinute: number;
  minsLeft: number;
  secsLeft: number;
} {
  const curMin = now.getMinutes();
  const curSec = now.getSeconds();
  const sorted = [...minutesSchedule].sort((a, b) => a - b);
  let next = sorted.find((m) => m > curMin);
  let deltaMin = 0;
  if (next === undefined) {
    next = sorted[0];
    deltaMin = 60 - curMin + next;
  } else {
    deltaMin = next - curMin;
  }
  const totalSec = Math.max(0, deltaMin * 60 - curSec);
  return {
    nextMinute: next,
    minsLeft: Math.floor(totalSec / 60),
    secsLeft: totalSec % 60,
  };
}
