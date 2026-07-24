# EngineerBrain HTTP Benchmark

Public, reproducible **retrieval** benchmark for [EngineerBrain](https://engineerbrain.knowitsolution.com):

| Mode | What it measures |
| --- | --- |
| **AI alone** | No EngineerBrain calls — company docs unavailable → recall/MRR = 0 on the fixture set |
| **AI + Keyword** | Live EngineerBrain HTTP with `KNOWLEDGE_SEARCH_BACKEND=keyword` |
| **AI + Hybrid** | Live EngineerBrain HTTP with `KNOWLEDGE_SEARCH_BACKEND=hybrid` |

This is **not** an LLM answer-quality score. It measures whether the agent can **find the right company documents** (recall@k / MRR) and search latency over MCP HTTP.

Repo: [github.com/numpea00/EngineerBrain-Benchmark](https://github.com/numpea00/EngineerBrain-Benchmark)

## Prerequisites

1. A running EngineerBrain process with `TRANSPORT=http` (default port `3100`).
2. One process exposes **one** search backend. To compare keyword and hybrid in one run, start two processes on different ports (example: keyword `:3101`, hybrid `:3100`).
3. Node.js ≥ 20.

## Setup

```bash
pnpm install
cp .env.example .env
# edit EB_HTTP_TOKEN, EB_KEYWORD_URL, EB_HYBRID_URL
```

## Run

```bash
pnpm bench
pnpm bench -- --modes=none,hybrid
pnpm bench -- --json --write
```

Results land in `results/latest.json` and `results/latest.md`.

## Fixtures

- `fixtures/search-golden.json` — scored company-knowledge queries
- `fixtures/search-golden-paraphrase.json` — paraphrase diagnostics (reported, not a fail gate)

## License

MIT
