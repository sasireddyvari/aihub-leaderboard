"""Optional public API catalog. Prices are provider-route estimates, not chat subscriptions."""
from datetime import datetime, timezone
from math import isfinite
import json
import re
from urllib.request import Request, urlopen

SOURCE = 'https://openrouter.ai/api/v1/models'
ALIASES = {'openai': 'openai', 'google': 'google', 'anthropic': 'anthropic',
           'deepseek': 'deepseek', 'meta': 'meta-llama', 'alibaba': 'qwen',
           'mistral': 'mistralai', 'xai': 'x-ai', 'zai': 'z-ai', 'moonshot': 'moonshotai'}


def canonical(name):
    return re.sub(r'[^a-z0-9]', '', str(name).lower())


def catalog_rows(items, text_rows):
    ranks = {}
    for row in text_rows:
        provider = ALIASES.get(row['organization'].lower())
        if provider:
            ranks.setdefault((provider, canonical(row['model_name'])), []).append(row)
    result = []
    for item in items:
        try:
            model_id = item['id']
            if '/' not in model_id or ':' in model_id:
                continue
            provider, slug = model_id.split('/', 1)
            if provider == 'openrouter':
                continue
            prices = item['pricing']
            prompt, completion = float(prices['prompt']), float(prices['completion'])
            if not all(isfinite(v) and v >= 0 for v in (prompt, completion)):
                continue
            if float(prices.get('request', 0) or 0) != 0:
                continue
            # Only exact normalized model identities; no fuzzy matching or stripping reasoning modes.
            matches = ranks.get((provider, canonical(slug)), [])
            match = matches[0] if len(matches) == 1 else None
            result.append({'id': model_id, 'provider': provider,
                           'input': prompt * 1_000_000, 'output': completion * 1_000_000,
                           'context': item.get('context_length'),
                           'tools': 'tools' in (item.get('supported_parameters') or []),
                           'rank': match['rank'] if match else None,
                           'score': match['score'] if match else None,
                           'published': match['published'] if match else None,
                           'hf': item.get('hugging_face_id')})
        except (KeyError, TypeError, ValueError):
            continue
    return result


def load_prices(text_rows):
    try:
        request = Request(SOURCE, headers={'Accept': 'application/json', 'User-Agent': 'ai-model-leaderboard/1.0'})
        with urlopen(request, timeout=30) as response:
            raw = response.read(15_000_001)
        if len(raw) > 15_000_000:
            raise ValueError('Catalog exceeds byte budget')
        rows = catalog_rows(json.loads(raw)['data'], text_rows)
        if not rows:
            raise ValueError('No usable catalog rows')
        print(f'API price catalog: {len(rows)} models; {sum(r["rank"] is not None for r in rows)} exact benchmark matches')
        return {'source': SOURCE, 'retrieved_at': datetime.now(timezone.utc).isoformat(timespec='seconds'),
                'rows': rows}
    except Exception as exc:
        print(f'API price catalog unavailable: {type(exc).__name__}')
        return {'source': SOURCE, 'retrieved_at': None, 'rows': [], 'error': type(exc).__name__}
