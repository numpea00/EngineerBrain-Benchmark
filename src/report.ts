import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { ModeReport } from './modes.js';

export type BenchReport = {
  generatedAt: string;
  methodology: 'retrieval-company-knowledge';
  repository: string;
  iterations: number;
  warmup: number;
  modes: {
    none: ModeReport;
    keyword?: ModeReport;
    hybrid?: ModeReport;
  };
};

export function buildMarkdown(report: BenchReport): string {
  const rows: Array<[string, ModeReport | undefined]> = [
    ['AI alone (no EngineerBrain)', report.modes.none],
    ['AI + EngineerBrain keyword', report.modes.keyword],
    ['AI + EngineerBrain hybrid', report.modes.hybrid],
  ];

  const lines = [
    '# EngineerBrain HTTP retrieval benchmark',
    '',
    `Generated: ${report.generatedAt}`,
    '',
    'Methodology: company-knowledge **retrieval** (recall@k / MRR). Not an LLM answer-quality score.',
    '',
    '| Mode | meanRecall | meanMrr | search p50 | search p95 | backend |',
    '| --- | ---: | ---: | ---: | ---: | --- |',
  ];

  for (const [label, mode] of rows) {
    if (!mode || mode.skipped) {
      lines.push(
        `| ${label} | — | — | — | — | skipped${mode?.skipReason ? `: ${mode.skipReason}` : ''} |`,
      );
      continue;
    }
    const lat = mode.latency;
    lines.push(
      `| ${label} | ${mode.quality.meanRecall.toFixed(3)} | ${mode.quality.meanMrr.toFixed(3)} | ${lat ? `${lat.p50Ms.toFixed(1)}ms` : '—'} | ${lat ? `${lat.p95Ms.toFixed(1)}ms` : '—'} | ${mode.activeBackend ?? 'n/a'} |`,
    );
  }

  lines.push(
    '',
    '## Notes',
    '',
    '- **AI alone**: no MCP calls; company docs are unavailable → recall/MRR = 0 on this fixture set.',
    '- **Keyword / Hybrid**: live EngineerBrain HTTP (`POST /mcp`) against a running process.',
    '- Paraphrase set (when present) is diagnostic and does not gate the run.',
    '',
  );

  return `${lines.join('\n')}\n`;
}

export function writeResults(
  outDir: string,
  report: BenchReport,
): { jsonPath: string; mdPath: string } {
  mkdirSync(outDir, { recursive: true });
  const jsonPath = path.join(outDir, 'latest.json');
  const mdPath = path.join(outDir, 'latest.md');
  writeFileSync(jsonPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  writeFileSync(mdPath, buildMarkdown(report), 'utf8');
  return { jsonPath, mdPath };
}
