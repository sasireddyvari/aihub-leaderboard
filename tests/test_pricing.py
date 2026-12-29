from pricing import catalog_rows


def test_exact_model_join_and_units():
    rows = [dict(model_name='Model-1', organization='openai', rank=2, score=100, published='2026-12-28')]
    item = dict(id='openai/model-1', pricing={'prompt':'0.000001','completion':'0.000002'}, supported_parameters=['tools'])
    result = catalog_rows([item], rows)[0]
    assert result['input'] == 1 and result['output'] == 2 and result['rank'] == 2 and result['tools']
    assert catalog_rows([{**item, 'id':'openai/model-1-high'}], rows)[0]['rank'] is None
    assert not catalog_rows([{**item, 'pricing': {'prompt':'-1','completion':'-1'}}], rows)
