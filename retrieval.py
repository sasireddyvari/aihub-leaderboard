"""Small attributed MTEB summaries; no model downloads or inference."""
from datetime import datetime, timezone
from math import isfinite
from urllib.parse import quote
from urllib.request import Request, urlopen
import json

BASE = 'https://mteb-leaderboard-backend.hf.space/v1'
BENCHMARK = 'MTEB(Multilingual, v2)'


def read_json(url, limit=25_000_000, timeout=35):
    request = Request(url, headers={'Accept': 'application/json', 'User-Agent': 'ai-model-leaderboard/1.0'})
    with urlopen(request, timeout=timeout) as response:
        data = response.read(limit + 1)
    if len(data) > limit:
        raise ValueError('Source response too large')
    return json.loads(data)


def parse_summary(data, kind):
    tasks = {t['name'] for t in data['tasksMeta']
             if t.get('type', '').lower() == kind.lower()}
    if not tasks:
        return []
    candidates = []
    for row in data['rows']:
        model = row['model']
        # No comparison against partially evaluated task sets.
        scores = row.get('scoresByTask', {})
        if not tasks.issubset({key for key, value in scores.items()
                               if isinstance(value, (float, int)) and isfinite(value)}):
            continue
        mean = next((v for k,v in row.get('scoresByTaskType', {}).items()
                     if k.lower() == kind.lower()), None)
        if not isinstance(mean, (float, int)) or not isfinite(mean):
            continue
        name = model.get('name')
        if not name:
            continue
        candidates.append({'name': name, 'score': mean,
                           'open': model.get('openWeights') is True,
                           'license': model.get('license'),
                           'parameters': model.get('totalParamsB'),
                           'dimensions': model.get('embeddingDim'),
                           'max_tokens': model.get('maxTokens'),
                           'trained_tasks': len(set(row.get('trainedOnTasks') or []) & tasks),
                           'tasks': len(tasks)})
    candidates.sort(key=lambda r: (-r['score'], r['name']))
    result, seen = [], set()
    for row in candidates:
        if row['name'] not in seen:
            seen.add(row['name'])
            row['rank'] = len(result) + 1
            result.append(row)
    # Keep only a concise factual summary of each category.
    groups = {'top': result[:5],
              'open': [r for r in result if r['open']][:5],
              'hosted': [r for r in result if not r['open']][:5],
              'small': [r for r in result if r['open'] and isinstance(r['parameters'], (int,float))
                        and 0 < r['parameters'] <= 1][:5]}
    return {'count': len(result), 'tasks': len(tasks), 'groups': groups}


def load_retrieval():
    try:
        source = BASE + '/benchmarks/' + quote(BENCHMARK, safe='') + '/scores'
        data = read_json(source)
        if data.get('benchmarkName') != BENCHMARK:
            raise ValueError('Unexpected benchmark')
        results = {kind: parse_summary(data, kind) for kind in ('Retrieval', 'Reranking')}
        print('MTEB:', {k: v.get('count',0) if v else 0 for k,v in results.items()})
        return {'benchmark': BENCHMARK, 'date': datetime.now(timezone.utc).date().isoformat(),
                'results': results}
    except Exception as exc:
        print('MTEB unavailable:', type(exc).__name__)
        return {'benchmark': BENCHMARK, 'results': {}, 'error': type(exc).__name__}
