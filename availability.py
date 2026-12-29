"""Verify model-family availability using metadata only; never download weights."""
from concurrent.futures import ThreadPoolExecutor
import json
import re
from urllib.request import Request, urlopen

from huggingface_hub import HfApi

AUTHORS = {
    'zai': 'zai-org', 'deepseek': 'deepseek-ai', 'google': 'google',
    'xiaomi': 'XiaomiMiMo', 'alibaba': 'Qwen', 'moonshot': 'moonshotai',
    'meta': 'meta-llama', 'mistral': 'mistralai', 'minimax': 'MiniMaxAI',
    'openai': 'openai', 'nvidia': 'nvidia', 'allenai': 'allenai',
    'tencent': 'tencent', 'stepfun': 'stepfun-ai', 'ibm': 'ibm-granite',
    'microsoft': 'microsoft', 'arcee-ai': 'arcee-ai',
    'meituan': 'meituan-longcat', 'reflection': 'reflectionai',
}
SAFE = re.compile(r'^[A-Za-z0-9][A-Za-z0-9._-]*$')
WEIGHT = re.compile(r'(^|/)(model[^/]*\.safetensors|pytorch_model[^/]*\.bin|[^/]+\.gguf|consolidated[^/]*\.safetensors)$', re.I)


def family(name):
    # Only remove explicit benchmark settings, not model sizes or versions.
    base = re.sub(r'\s*\((?:max|xhigh|high|medium|low|minimal|thinking|non-thinking)(?:,\s*\d{8})?\)$', '', name, flags=re.I)
    base = re.sub(r'[- ]20\d{6}$', '', base)
    return re.sub(r'\s+', '-', base.strip())


def candidate_ids(row):
    author = AUTHORS.get(row['organization'].lower())
    slug = family(row['model_name'])
    if not author or not SAFE.fullmatch(slug):
        return []
    ids = [f'{author}/{slug}']
    if author == 'google' and slug.lower().startswith('gemma-'):
        ids.insert(0, f'{author}/{slug}-it')
    return ids


def verify_hf(row, api):
    for repo in candidate_ids(row):
        try:
            info = api.model_info(repo, timeout=10, token=False)
            if info.private or info.disabled:
                continue
            files = [s.rfilename for s in (info.siblings or [])]
            if not any(WEIGHT.search(path) for path in files):
                continue
            return {'hf': 'https://huggingface.co/' + info.id, 'repo': info.id,
                    'gated': bool(info.gated), 'family_match': True}
        except Exception:
            continue
    return {}


def verify_ollama(row):
    slug = family(row['model_name']).lower()
    if not SAFE.fullmatch(slug):
        return {}
    # An actual local model blob is required. A cloud-only listing is not enough.
    url = f'https://registry.ollama.ai/v2/library/{slug}/manifests/latest'
    try:
        req = Request(url, headers={'Accept':'application/vnd.docker.distribution.manifest.v2+json',
                                    'User-Agent':'ai-model-leaderboard/1.0'})
        with urlopen(req, timeout=6) as response:
            raw = response.read(1_000_001)
        if len(raw) > 1_000_000:
            return {}
        data = json.loads(raw)
        if any(layer.get('mediaType') == 'application/vnd.ollama.image.model'
               and int(layer.get('size', 0)) > 100_000_000
               for layer in data.get('layers', [])):
            return {'ollama': f'https://ollama.com/library/{slug}', 'ollama_tag': slug + ':latest'}
    except Exception:
        pass
    return {}


def enrich(boards, *, per_board=14, max_families=80):
    relevant = {'text_style_control','text','agent_capability','agent','search_factuality',
                'document_style_control','document','webdev','vision_style_control','vision'}
    candidates = {}
    for b in boards:
        if b['category'] != 'overall' or b['arena'] not in relevant:
            continue
        rows = [r for r in b['rows'] if r['license_group'] in ('permissive','custom')]
        for row in rows[:per_board]:
            key = (row['organization'].lower(), family(row['model_name']).lower())
            candidates.setdefault(key, row)
    candidates = dict(list(candidates.items())[:max_families])

    def check(item):
        key, row = item
        found = verify_hf(row, HfApi())
        found.update(verify_ollama(row))
        return key, found

    with ThreadPoolExecutor(max_workers=10) as pool:
        found = dict(pool.map(check, candidates.items()))
    for board in boards:
        for row in board['rows']:
            key = (row['organization'].lower(), family(row['model_name']).lower())
            row['availability'] = found.get(key, {})
    print(f'Availability: {sum(bool(v) for v in found.values())}/{len(found)} checked families with weight evidence')
    return {'checked': len(found), 'verified': sum(bool(v) for v in found.values())}
