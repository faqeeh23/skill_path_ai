"""Bounded read-only catalog load smoke. It is not a production capacity benchmark."""
import argparse
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from time import perf_counter
from urllib.parse import urlparse
import httpx

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--url', default='http://localhost:8005/api/catalog/paths')
    args = parser.parse_args()
    if urlparse(args.url).hostname not in ('localhost', '127.0.0.1'):
        parser.error('This smoke check only targets local services.')
    def request(_):
        start = perf_counter()
        try:
            response = httpx.get(args.url, timeout=15)
            return {'code': response.status_code, 'ms': (perf_counter()-start)*1000, 'json': isinstance(response.json(), dict)}
        except Exception as error:
            return {'code': 0, 'ms': (perf_counter()-start)*1000, 'error': type(error).__name__}
    start = perf_counter()
    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(request, range(32)))
    times = sorted(r['ms'] for r in results)
    report = {'requests': len(results), 'concurrency': 4, 'successes': sum(r['code'] == 200 and r.get('json', False) for r in results), 'p95_ms': round(times[30], 2), 'wall_seconds': round(perf_counter()-start, 2), 'status_codes': {str(code): sum(r['code'] == code for r in results) for code in {r['code'] for r in results}}}
    output = Path('evaluations/reports/http-smoke.json'); output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(report, indent=2), encoding='utf-8'); print(json.dumps(report))
    return int(report['successes'] != 32)

if __name__ == '__main__':
    raise SystemExit(main())
