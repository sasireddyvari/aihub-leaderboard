from recommendations import license_group, recommendations


def row(name, rank, license):
    return dict(model_name=name, rank=rank, license=license, score=100-rank,
                published='2026-12-28', organization='test')


def board(arena, rows, category='overall'):
    return dict(arena=arena, category=category, score_type='rating', rows=rows)


def test_license_group():
    for label in ('Apache 2.0', 'Apache-2.0', 'MIT', 'BSD-3-Clause'):
        assert license_group(label) == 'permissive'
    assert license_group('Proprietary') == 'proprietary'
    for label in ('Unknown', 'Custom open weights', 'Non-commercial', 'MIT-like'):
        assert license_group(label) == 'other'


def test_cards_preserve_rank_and_exclude_unknown():
    rows = [row('unknown', 1, 'Unknown'), row('closed', 2, 'Proprietary'),
            row('open', 3, 'Apache 2.0'), row('other', 4, 'MIT')]
    cards = {c['id']: c for c in recommendations([board('agent_capability', rows),
             board('search_factuality', list(reversed(rows)))])}
    assert cards['agent']['model']['model_name'] == 'unknown'
    assert cards['agent_open']['model']['rank'] == 3
    assert cards['agent_closed']['model']['rank'] == 2
    assert cards['rag_open']['model']['model_name'] == 'open'
    assert cards['rag_closed']['model']['model_name'] == 'closed'
    assert cards['coding']['model'] is None


def test_no_cross_category_fallback():
    cards = {c['id']: c for c in recommendations([
        board('text_style_control', [row('model', 1, 'MIT')]),
        board('search_factuality', [row('model', 1, 'MIT')], 'other')])}
    assert cards['rag_open']['model'] is None
    assert cards['general']['model']['rank'] == 1


def test_agent_fallback_and_ties():
    cards = {c['id']: c for c in recommendations([
        board('agent', [row('B', 1, 'MIT'), row('A', 1, 'MIT')])])}
    assert cards['agent_open']['model']['model_name'] == 'A'
    assert cards['agent_open']['tied'] == 2

def test_classification_and_document_fallback():
    from recommendations import classify
    boards = [board('text_style_control', [row('A', 1, 'MIT'), row('B', 2, 'Modified MIT')]),
              board('search_factuality', [row('closed', 1, 'Proprietary')]),
              board('document_style_control', [row('open', 3, 'Apache 2.0')])]
    inventory = classify(boards)
    assert inventory[0]['licenses'] == {'permissive': 1, 'custom': 1}
    cards = {c['id']: c for c in recommendations(boards)}
    assert cards['general_open']['model']['model_name'] == 'A'
    assert cards['rag_open']['model']['model_name'] == 'open'
    assert cards['rag_open']['fallback']
