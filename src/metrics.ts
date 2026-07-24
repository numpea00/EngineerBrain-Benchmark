export type LatencyStats = {
  n: number;
  minMs: number;
  maxMs: number;
  meanMs: number;
  p50Ms: number;
  p95Ms: number;
};

export function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((p / 100) * sorted.length) - 1),
  );
  return sorted[idx] ?? 0;
}

export function stats(samples: number[]): LatencyStats {
  const sorted = [...samples].sort((a, b) => a - b);
  const sum = sorted.reduce((s, n) => s + n, 0);
  return {
    n: sorted.length,
    minMs: Number((sorted[0] ?? 0).toFixed(2)),
    maxMs: Number((sorted[sorted.length - 1] ?? 0).toFixed(2)),
    meanMs: Number((sum / Math.max(sorted.length, 1)).toFixed(2)),
    p50Ms: Number(percentile(sorted, 50).toFixed(2)),
    p95Ms: Number(percentile(sorted, 95).toFixed(2)),
  };
}

export function recallAtK(hitIds: string[], expectIds: string[]): number {
  if (expectIds.length === 0) return 1;
  const found = expectIds.filter((id) => hitIds.includes(id));
  return found.length / expectIds.length;
}

export function mrrAtK(hitIds: string[], expectIds: string[]): number {
  let best = 0;
  for (const expectId of expectIds) {
    const rank = hitIds.indexOf(expectId);
    if (rank >= 0) best = Math.max(best, 1 / (rank + 1));
  }
  return best;
}
