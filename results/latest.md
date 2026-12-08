# EngineerBrain HTTP retrieval benchmark

Generated: 2026-12-08T03:48:54.501Z

Methodology: company-knowledge **retrieval** (recall@k / MRR). Not an LLM answer-quality score.

| Mode | meanRecall | meanMrr | search p50 | search p95 | backend |
| --- | ---: | ---: | ---: | ---: | --- |
| AI alone (no EngineerBrain) | 0.000 | 0.000 | — | — | n/a |
| AI + EngineerBrain keyword | 1.000 | 0.875 | 1.7ms | 3.6ms | keyword |
| AI + EngineerBrain hybrid | 1.000 | 0.875 | 7.5ms | 8.9ms | hybrid |

## Notes

- **AI alone**: no MCP calls; company docs are unavailable → recall/MRR = 0 on this fixture set.
- **Keyword / Hybrid**: live EngineerBrain HTTP (`POST /mcp`) against a running process.
- Paraphrase set (when present) is diagnostic and does not gate the run.

