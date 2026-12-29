from recommendations import license_group, recommendations, classify
from availability import family, candidate_ids, verify_hf
from types import SimpleNamespace


def row(name, rank, license, availability=None):
    return dict(model_name=name, rank=rank, license=license, score=100-rank,
                published='2026-12-28', organization='test', availability=availability or {})


def board(arena, rows, category='overall'):
    return dict(arena=arena, category=category, score_type='rating', rows=rows)


def test_license_group():
    assert license_group('Apache 2.0') == 'permissive'
    assert license_group('MIT') == 'permissive'
    assert license_group('Modified MIT') == 'custom'
    assert license_group('Proprietary') == 'proprietary'
    assert license_group('Unknown') == 'other'


def test_picks_require_weight_evidence():
    rows = [row('closed', 1, 'Proprietary'), row('unverified', 2, 'MIT'),
            row('open', 3, 'Modified MIT', {'hf':'https://huggingface.co/example/model'})]
    cards = {c['id']: c for c in recommendations([board('agent_capability', rows)])}
    assert cards['agent_open']['model']['rank'] == 3
    assert cards['agent_closed']['model']['rank'] == 1


def test_rag_fallback():
    boards = [board('search_factuality', [row('closed', 1, 'Proprietary')]),
              board('document_style_control', [row('open', 3, 'Apache 2.0', {'hf':'url'})])]
    cards = {c['id']: c for c in recommendations(boards)}
    assert cards['rag_open']['fallback']
    assert cards['rag_open']['model']['model_name'] == 'open'
    assert classify(boards)[0]['licenses'] == {'proprietary': 1}


def test_family_identity_and_weight_check():
    assert family('GLM-5.3 (Max)') == 'GLM-5.3'
    assert family('Gemma 4 31B') == 'Gemma-4-31B'
    model = dict(model_name='GLM-5.3 (Max)', organization='zai')
    assert candidate_ids(model) == ['zai-org/GLM-5.3']
    class API:
        def model_info(self, repo, **kwargs):
            return SimpleNamespace(id=repo, private=False, disabled=False, gated=False,
                                   siblings=[SimpleNamespace(rfilename='model-00001-of-00002.safetensors')])
    assert verify_hf(model, API())['repo'] == 'zai-org/GLM-5.3'
    class Empty:
        def model_info(self, repo, **kwargs):
            return SimpleNamespace(id=repo, private=False, disabled=False, gated=False,
                                   siblings=[SimpleNamespace(rfilename='README.md')])
    assert not verify_hf(model, Empty())
