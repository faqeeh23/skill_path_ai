from math import ceil
from statistics import mean, median


def summarize_latency(cases: list[dict]) -> dict:
    stages = sorted({stage for case in cases for stage in case["latency_ms"]})
    summary = {}
    for stage in stages:
        samples = sorted(case["latency_ms"][stage] for case in cases if stage in case["latency_ms"])
        summary[stage] = {
            "samples": len(samples),
            "mean": round(mean(samples), 2),
            "median": round(median(samples), 2),
            "p95": round(samples[ceil(0.95 * len(samples)) - 1], 2),
        }
    return summary
