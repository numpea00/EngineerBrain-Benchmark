/**
 * EngineerBrain HTTP retrieval benchmark (public).
 *
 * Compares:
 *   - none: AI alone (no EngineerBrain calls)
 *   - keyword: live EB HTTP with keyword search
 *   - hybrid: live EB HTTP with hybrid search
 *
 * Usage:
 *   pnpm bench
 *   pnpm bench -- --modes=none,hybrid
 *   pnpm bench -- --json --write
 *
 * Requires a running EngineerBrain HTTP process (TRANSPORT=http).
 * One process = one backend — set EB_KEYWORD_URL and EB_HYBRID_URL to different ports.
 */
import { config as loadDotenv } from 'dotenv';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectEbMcp, healthCheck } from './mcpClient.js';
import { runEbMode, runNoneMode, type GoldenCase, type ModeName } from './modes.js';
import { buildMarkdown, writeResults, type BenchReport } from './report.js';

loadDotenv({ quiet: true });

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const jsonOnly = args.includes('--json');
const writeOut = args.includes('--write') || !args.includes('--no-write');

function argValue(flag: string): string | undefined {
  const hit = args.find((a) => a.startsWith(`${flag}=`));
  return hit?.slice(flag.length + 1);
}

const modesArg = argValue('--modes') ?? 'none,keyword,hybrid';
const selected = new Set(
  modesArg
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean) as ModeName[],
);

const iterations = Math.max(
  1,
  Number(argValue('--iterations') ?? process.env.BENCH_ITERATIONS ?? 5),
);
const warmup = Math.max(
  0,
  Number(argValue('--warmup') ?? process.env.BENCH_WARMUP ?? 1),
);

const token = process.env.EB_HTTP_TOKEN ?? '';
const sharedUrl = process.env.EB_HTTP_URL?.replace(/\/$/, '');
const keywordUrl = (
  process.env.EB_KEYWORD_URL ??
  sharedUrl ??
  ''
).replace(/\/$/, '');
const hybridUrl = (
  process.env.EB_HYBRID_URL ??
  sharedUrl ??
  ''
).replace(/\/$/, '');

const golden = JSON.parse(
  readFileSync(path.join(root, 'fixtures/search-golden.json'), 'utf8'),
) as GoldenCase[];
const paraphrase = JSON.parse(
  readFileSync(path.join(root, 'fixtures/search-golden-paraphrase.json'), 'utf8'),
) as GoldenCase[];

if (!jsonOnly) {
  console.log('EngineerBrain HTTP retrieval benchmark');
  console.log(`  modes=${[...selected].join(',')}  iterations=${iterations}  warmup=${warmup}`);
  console.log('');
}

const report: BenchReport = {
  generatedAt: new Date().toISOString(),
  methodology: 'retrieval-company-knowledge',
  repository: 'https://github.com/numpea00/EngineerBrain-Benchmark',
  iterations,
  warmup,
  modes: {
    none: runNoneMode(golden),
  },
};

if (!selected.has('none')) {
  // still keep none in report for landing consistency when explicitly skipped
  report.modes.none = {
    ...report.modes.none,
    skipped: true,
    skipReason: 'not selected',
  };
}

async function runConnected(
  mode: 'keyword' | 'hybrid',
  url: string,
  expected: 'keyword' | 'hybrid',
) {
  if (!url) {
    report.modes[mode] = {
      mode,
      skipped: true,
      skipReason: `set EB_${mode.toUpperCase()}_URL or EB_HTTP_URL`,
      latency: null,
      quality: { cases: 0, meanRecall: 0, meanMrr: 0, fails: [] },
    };
    return;
  }
  if (!token) {
    report.modes[mode] = {
      mode,
      skipped: true,
      skipReason: 'set EB_HTTP_TOKEN',
      latency: null,
      quality: { cases: 0, meanRecall: 0, meanMrr: 0, fails: [] },
    };
    return;
  }

  const ok = await healthCheck(url);
  if (!ok) {
    report.modes[mode] = {
      mode,
      skipped: true,
      skipReason: `health check failed at ${url}`,
      baseUrl: url,
      latency: null,
      quality: { cases: 0, meanRecall: 0, meanMrr: 0, fails: [] },
    };
    return;
  }

  if (!jsonOnly) console.log(`Mode: ${mode} @ ${url}`);
  const session = await connectEbMcp(url, token);
  try {
    report.modes[mode] = await runEbMode({
      mode,
      session,
      golden,
      paraphrase,
      iterations,
      warmup,
      expectedBackend: expected,
    });
    const m = report.modes[mode]!;
    if (!jsonOnly) {
      console.log(
        `  backend=${m.activeBackend}  docs=${m.catalogTotal ?? '?'}  meanRecall=${m.quality.meanRecall}  meanMrr=${m.quality.meanMrr}`,
      );
      if (m.latency) {
        console.log(
          `  latency p50=${m.latency.p50Ms}ms  p95=${m.latency.p95Ms}ms`,
        );
      }
      if (m.paraphrase) {
        console.log(
          `  paraphrase meanRecall=${m.paraphrase.meanRecall}  meanMrr=${m.paraphrase.meanMrr}`,
        );
      }
      console.log('');
    }
  } finally {
    await session.close();
  }
}

if (selected.has('none') && !jsonOnly) {
  console.log('Mode: none (no EngineerBrain)');
  console.log('  meanRecall=0  meanMrr=0  (company docs unavailable)');
  console.log('');
}

if (selected.has('keyword')) {
  await runConnected('keyword', keywordUrl, 'keyword');
}
if (selected.has('hybrid')) {
  await runConnected('hybrid', hybridUrl, 'hybrid');
}

if (jsonOnly) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(buildMarkdown(report).trimEnd());
}

if (writeOut) {
  const { jsonPath, mdPath } = writeResults(path.join(root, 'results'), report);
  if (!jsonOnly) {
    console.log(`\nWrote ${jsonPath}`);
    console.log(`Wrote ${mdPath}`);
  }
}
