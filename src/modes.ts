import { performance } from 'node:perf_hooks';
import {
  mrrAtK,
  recallAtK,
  stats,
  type LatencyStats,
} from './metrics.js';
import type { EbMcpSession } from './mcpClient.js';

export type GoldenCase = {
  id: string;
  text: string;
  type?: string;
  domain?: string;
  expectIds: string[];
  k?: number;
  paraphrase?: boolean;
};

export type ModeName = 'none' | 'keyword' | 'hybrid';

export type ModeReport = {
  mode: ModeName;
  skipped?: boolean;
  skipReason?: string;
  baseUrl?: string;
  activeBackend?: string;
  catalogTotal?: number;
  latency: LatencyStats | null;
  quality: {
    cases: number;
    meanRecall: number;
    meanMrr: number;
    fails: Array<{ id: string; missing: string[] }>;
  };
  paraphrase?: {
    cases: number;
    meanRecall: number;
    meanMrr: number;
  };
};

export function runNoneMode(golden: GoldenCase[]): ModeReport {
  const qualityRows = golden.map((c) => ({
    id: c.id,
    recall: 0,
    mrr: 0,
    missing: [...c.expectIds],
  }));
  return {
    mode: 'none',
    latency: null,
    quality: {
      cases: qualityRows.length,
      meanRecall: 0,
      meanMrr: 0,
      fails: qualityRows.map((r) => ({ id: r.id, missing: r.missing })),
    },
  };
}

export async function runEbMode(opts: {
  mode: 'keyword' | 'hybrid';
  session: EbMcpSession;
  golden: GoldenCase[];
  paraphrase: GoldenCase[];
  iterations: number;
  warmup: number;
  expectedBackend: 'keyword' | 'hybrid';
}): Promise<ModeReport> {
  const status = await opts.session.brainStatus();
  const activeBackend = status.searchBackend;
  if (activeBackend && activeBackend !== opts.expectedBackend) {
    console.warn(
      `  warn: ${opts.mode} URL reports searchBackend=${activeBackend} (expected ${opts.expectedBackend})`,
    );
  }

  const searchOnce = async (c: GoldenCase) => {
    const hits = await opts.session.callSearch({
      type: c.type,
      text: c.text,
      domain: c.domain,
      limit: c.k ?? 10,
    });
    return hits.map((h) => h.id);
  };

  for (let i = 0; i < opts.warmup; i++) {
    const c = opts.golden[i % opts.golden.length]!;
    await searchOnce(c);
  }

  const samples: number[] = [];
  for (let i = 0; i < opts.iterations; i++) {
    const c = opts.golden[i % opts.golden.length]!;
    const t0 = performance.now();
    await searchOnce(c);
    samples.push(performance.now() - t0);
  }
  const latency = stats(samples);

  const qualityRows: Array<{
    id: string;
    recall: number;
    mrr: number;
    missing: string[];
  }> = [];

  for (const c of opts.golden) {
    const hitIds = await searchOnce(c);
    const expectIds = c.expectIds;
    qualityRows.push({
      id: c.id,
      recall: recallAtK(hitIds, expectIds),
      mrr: mrrAtK(hitIds, expectIds),
      missing: expectIds.filter((id) => !hitIds.includes(id)),
    });
  }

  const meanRecall =
    qualityRows.reduce((s, r) => s + r.recall, 0) /
    Math.max(qualityRows.length, 1);
  const meanMrr =
    qualityRows.reduce((s, r) => s + r.mrr, 0) / Math.max(qualityRows.length, 1);

  let paraphraseBlock: ModeReport['paraphrase'];
  if (opts.paraphrase.length > 0) {
    const paraRows = [];
    for (const c of opts.paraphrase) {
      const hitIds = await searchOnce(c);
      paraRows.push({
        recall: recallAtK(hitIds, c.expectIds),
        mrr: mrrAtK(hitIds, c.expectIds),
      });
    }
    paraphraseBlock = {
      cases: paraRows.length,
      meanRecall: Number(
        (
          paraRows.reduce((s, r) => s + r.recall, 0) / Math.max(paraRows.length, 1)
        ).toFixed(4),
      ),
      meanMrr: Number(
        (
          paraRows.reduce((s, r) => s + r.mrr, 0) / Math.max(paraRows.length, 1)
        ).toFixed(4),
      ),
    };
  }

  return {
    mode: opts.mode,
    baseUrl: opts.session.baseUrl,
    activeBackend: activeBackend ?? opts.expectedBackend,
    catalogTotal: status.catalogTotal,
    latency,
    quality: {
      cases: qualityRows.length,
      meanRecall: Number(meanRecall.toFixed(4)),
      meanMrr: Number(meanMrr.toFixed(4)),
      fails: qualityRows
        .filter((r) => r.missing.length > 0)
        .map((r) => ({ id: r.id, missing: r.missing })),
    },
    paraphrase: paraphraseBlock,
  };
}
