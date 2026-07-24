# EngineerBrain HTTP retrieval benchmark

Generated: 2026-07-24T14:00:48.528Z

Methodology: company-knowledge **retrieval** (recall@k / MRR). Not an LLM answer-quality score.

| Mode | meanRecall | meanMrr | search p50 | search p95 | backend |
| --- | ---: | ---: | ---: | ---: | --- |
| AI alone (no EngineerBrain) | 0.000 | 0.000 | — | — | n/a |
| AI + EngineerBrain keyword | 1.000 | 0.950 | 9.3ms | 15.0ms | keyword |
| AI + EngineerBrain hybrid | 1.000 | 0.950 | 13.9ms | 61.9ms | hybrid |

## Notes

- **AI alone**: no MCP calls; company docs are unavailable → recall/MRR = 0 on this fixture set.
- **Keyword / Hybrid**: live EngineerBrain HTTP (POST /mcp) against a running process.
- Keyword row kept from last keyword-backend run (HEAD); hybrid refreshed 2026-07-24 against live hybrid.
- Paraphrase set (when present) is diagnostic and does not gate the run.

