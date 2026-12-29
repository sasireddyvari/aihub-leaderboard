"""Rank within a published board; never blend incompatible benchmark scores."""
import re


def license_group(value):
    name = re.sub(r'[^a-z0-9]', '', str(value).lower())
    if name in {'mit', 'mitlicense', 'apache20', 'apache2', 'apachelicense20',
                'bsd2clause', 'bsd3clause', 'isc'}:
        return 'permissive'
    if name == 'proprietary':
        return 'proprietary'
    if (name in {'modifiedmit', 'gemma', 'gemmalicense', 'deepseek', 'deepseeklicense',
                 'openmdw11', 'nvidiaopenmodel', 'nvidiaopen', 'minimaxcommunitylicense'}
            or name.startswith(('llama', 'mistralecosystemopenweight', 'kimik'))):
        return 'custom'
    return 'other'


TEXT = ('text_style_control', 'text')
AGENT = ('agent_capability', 'agent')
RAG = ('search_factuality',)
DOCUMENT = ('document_style_control', 'document')
SPECS = (
    ('general', 'Best general-purpose model', TEXT, None),
    ('general_open', 'Best permissively licensed text model', TEXT, 'permissive'),
    ('general_closed', 'Best proprietary text model', TEXT, 'proprietary'),
    ('agent', 'Best agentic AI model', AGENT, None),
    ('agent_open', 'Best permissively licensed agent', AGENT, 'permissive'),
    ('agent_closed', 'Best proprietary agent', AGENT, 'proprietary'),
    ('rag', 'Best RAG candidate', RAG, None),
    ('rag_open', 'Best permissively licensed RAG candidate', RAG, 'permissive'),
    ('rag_closed', 'Best proprietary RAG candidate', RAG, 'proprietary'),
    ('coding', 'Best web coding model', ('webdev',), None),
    ('vision', 'Best visual understanding model', ('vision_style_control', 'vision'), None),
    ('document', 'Best document understanding model', DOCUMENT, None),
)


def select_board(boards, arenas):
    return next((b for a in arenas for b in boards
                 if b['arena'] == a and b['category'] == 'overall'), None)


def eligible(board, group=None):
    return sorted((r for r in board['rows'] if group is None
                   or license_group(r['license']) == group),
                  key=lambda r: (r['rank'], r['model_name'])) if board else []


def recommendations(boards):
    cards = []
    for key, title, arenas, group in SPECS:
        board = select_board(boards, arenas)
        rows = eligible(board, group)
        fallback = False
        # A document benchmark is only a secondary proxy, not a measured RAG score.
        if not rows and key == 'rag_open':
            document = select_board(boards, DOCUMENT)
            candidates = eligible(document, group)
            if candidates:
                board, rows, fallback = document, candidates, True
        reason = ('Leading published text preference rank; test on your domain.'
                  if arenas == TEXT else
                  'Leading published agent capability rank; validate tools and failure recovery.'
                  if arenas == AGENT else
                  'Search factuality is a proxy for grounded answers, not end-to-end RAG.'
                  if arenas == RAG else
                  'Leading published rank for this capability; test your own workload.')
        if fallback:
            reason = 'No permissively licensed search-factuality candidate. Document understanding is a fallback shortlist only; evaluate RAG faithfulness and retrieval separately.'
        if group == 'permissive':
            reason += ' Verify downloadable weights and serving requirements.'
        if group == 'proprietary':
            reason += ' Check API access, pricing and data policy.'
        card = {'id': key, 'title': title, 'reason': reason, 'model': None,
                'group': 'General AI' if arenas == TEXT else 'Agentic AI' if arenas == AGENT else
                'RAG & grounding' if arenas == RAG else 'Specialized tasks',
                'fallback': fallback}
        if board:
            card.update(arena=board['arena'], category=board['category'], score_type=board['score_type'])
        if rows:
            card['model'] = rows[0]
            card['tied'] = sum(r['rank'] == rows[0]['rank'] for r in rows)
        else:
            card['reason'] = 'No matching candidate in the available published benchmark; no substitute score is assumed.'
        cards.append(card)
    return cards


def classify(boards):
    inventory = []
    for board in boards:
        counts = {}
        for row in board['rows']:
            group = license_group(row['license'])
            row['license_group'] = group
            counts[group] = counts.get(group, 0) + 1
        inventory.append({'arena': board['arena'], 'category': board['category'],
                          'rows': len(board['rows']), 'licenses': counts,
                          'published': board['rows'][0]['published']})
    return inventory
