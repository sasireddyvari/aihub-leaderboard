from retrieval import parse_summary


def test_task_coverage_and_separate_ranks():
    def row(name, value, open_weights=True, complete=True):
        return {'model': {'name':name, 'openWeights':open_weights, 'totalParamsB':.5},
                'scoresByTask':{'a':value, **({'b':value} if complete else {})},
                'scoresByTaskType':{'Retrieval':value}, 'trainedOnTasks':[]}
    data={'tasksMeta':[{'name':'a','type':'Retrieval'},{'name':'b','type':'Retrieval'}],
          'rows':[row('incomplete',.99,complete=False),row('hosted',.9,False),row('open',.8)]}
    result=parse_summary(data,'Retrieval')
    assert result['count']==2
    assert result['groups']['top'][0]['name']=='hosted'
    assert result['groups']['small'][0]['rank']==2
    assert not parse_summary(data,'Reranking')
