# EngineerBrain HTTP retrieval benchmark

Generated: 2026-07-24T13:01:23.886Z

Methodology: company-knowledge **retrieval** (recall@k / MRR). Not an LLM answer-quality score.

| Mode | meanRecall | meanMrr | search p50 | search p95 | backend |
| --- | ---: | ---: | ---: | ---: | --- |
| AI alone (no EngineerBrain) | 0.000 | 0.000 | — | — | n/a |
| AI + EngineerBrain keyword | 1.000 | 0.950 | 9.6ms | 13.6ms | keyword |
| AI + EngineerBrain hybrid | 1.000 | 0.950 | 17.9ms | 54.6ms | hybrid |

## Notes

- **AI alone**: no MCP calls; company docs are unavailable → recall/MRR = 0 on this fixture set.
- **Keyword / Hybrid**: live EngineerBrain HTTP (`POST /mcp`) against a running process.
- Paraphrase set (when present) is diagnostic and does not gate the run.

