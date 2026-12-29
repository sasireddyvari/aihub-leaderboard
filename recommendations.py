"""Decision cards derived from published ranks, not a separate benchmark."""
import re


def license_group(value):
    # Only explicit, familiar permissive licenses are classified automatically.
    # A license label alone does not establish open-source AI compliance.
    name = re.sub(r'[^a-z0-9]', '', str(value).lower())
    if name in {'mit', 'mitlicense', 'apache20', 'apache2', 'apachelicense20',
                'bsd2clause', 'bsd3clause', 'isc'}:
        return 'permissive'
    if name == 'proprietary':
        return 'proprietary'
    return 'other'


AGENT = ('agent_capability', 'agent')
RAG = ('search_factuality',)
TEXT = ('text_style_control', 'text')
SPECS = (
    ('agent', 'Best for agentic AI', AGENT, None,
     'Highest published overall agent rank. A starting point for multi-step workflows and tool use; test your own tools and failure cases.'),
    ('agent_open', 'Open-weight agent pick', AGENT, 'permissive',
     'Highest-ranked agent candidate with a recognized permissive license label. Check weight availability, serving requirements and tool support.'),
    ('rag_open', 'Open-weight RAG pick', RAG, 'permissive',
     'Highest-ranked permissively licensed model on search factuality, a proxy for evidence-based answering. Validate retrieval, faithfulness and citations on your documents.'),
    ('agent_closed', 'Proprietary agent pick', AGENT, 'proprietary',
     'Highest-ranked proprietary candidate on the overall agent board. Consider hosted API access, tool reliability, cost and data policy.'),
    ('rag_closed', 'Proprietary RAG pick', RAG, 'proprietary',
     'Highest-ranked proprietary model on search factuality. This is a shortlist for grounded Q&A, not an end-to-end RAG benchmark.'),
    ('general', 'Best for general AI', TEXT, None,
     'Highest published overall text rank, useful for general language tasks. Check latency, price and domain-specific quality.'),
    ('coding', 'Best for coding', ('webdev',), None,
     'Highest published overall web development rank. Useful for coding shortlists; evaluate your own languages and repositories.'),
    ('vision', 'Best for visual understanding', ('vision_style_control', 'vision'), None,
     'Highest published overall vision rank. Test on your own images and document layouts before deployment.'),
)


def recommendations(boards):
    by_key = {(b['arena'], b['category']): b for b in boards}
    cards = []
    for key, title, arenas, group, reason in SPECS:
        board = next((by_key[(arena, 'overall')] for arena in arenas
                      if (arena, 'overall') in by_key), None)
        card = {'id': key, 'title': title, 'reason': reason, 'model': None}
        if board:
            rows = [r for r in board['rows']
                    if group is None or license_group(r['license']) == group]
            card.update(arena=board['arena'], category=board['category'],
                        score_type=board['score_type'])
            if rows:
                best = min(rows, key=lambda r: (r['rank'], r['model_name']))
                card['model'] = best
                card['tied'] = sum(r['rank'] == best['rank'] for r in rows)
            else:
                card['reason'] = 'No matching licensed candidate in this published board. Unknown and custom licenses are not assumed to be open.'
        else:
            card['reason'] = 'No overall leaderboard for this capability in the current source snapshot.'
        cards.append(card)
    return cards
