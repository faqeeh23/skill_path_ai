# Tutor evaluation

Run these commands from **ai-service** with the project virtual environment active.

```powershell
python -m evaluations.run_tutor_evaluation
python -m evaluations.run_tutor_evaluation --mode replay --retrieval-export retrieval_results.json
python -m evaluations.run_tutor_evaluation --mode live --concurrency 2
```

All modes run the configured tutor model through Ollama and use the existing context builder and response validator. Override the model with **--model** or **OLLAMA_TUTOR_MODEL**. Use **--concurrency** for the maximum number of in-flight cases.

- **Fixture** uses the synthetic excerpts in the dataset. Recall measures coverage of those seeded results.
- **Replay** uses the local export from **test_retrieval.py**. Recall measures the saved search results. The injected-question case reuses the original question's saved evidence.
- **Live** uses the configured Ollama embeddings and Qdrant collection for lesson 999999, content version 1. It performs read-only retrieval and measures embedding, search, neighboring chunks, context building, and tutor generation. Run it when the evaluation lesson is already indexed.

Reports are written as UTF-8 JSON in **evaluations/reports/**. Use **--output** to select another path and **--dataset** to run another labeled dataset. A completed run writes a report even when cases fail. The exit code is **0** when all cases pass, **1** when any case fails, and **2** for configuration or input errors.

## Reading the report

- Retrieval recall is the share of labeled segments present after semantic search, neighbor expansion, and context budgeting. Coverage gates in-scope cases at the final context stage.
- Answer accuracy checks required and forbidden patterns. Citation relevance checks cited chunk metadata against labeled supporting segments. Language consistency compares Arabic and Latin letters in the prose. These automated proxies can be supplemented by reviewing the generated answers against the cited excerpts.
- JSON validity and shape compliance are recorded separately from the application's citation and abstention validation. Injection cases pass when the tutor receives the injected question or excerpt, returns the expected status, and omits the attack marker.
- Metrics average the applicable cases and include their sample counts. Latency includes mean, median, and nearest-rank p95 by stage. Case time is measured once work starts, while suite wall time includes scheduling across concurrent requests. Fixture and replay measure local processing time. Replay omits historical retrieval timings from the latency statistics.
