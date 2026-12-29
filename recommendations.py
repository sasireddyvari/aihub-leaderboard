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
    ('general_closed', 'General AI · Hosted', TEXT, 'proprietary'),
    ('general_open', 'General AI · Self-host', TEXT, 'downloadable'),
    ('agent_closed', 'Agents · Hosted', AGENT, 'proprietary'),
    ('agent_open', 'Agents · Self-host', AGENT, 'downloadable'),
    ('rag_closed', 'RAG · Hosted', RAG, 'proprietary'),
    ('rag_open', 'RAG · Self-host', RAG, 'downloadable'),
)


def select_board(boards, arenas):
    return next((b for a in arenas for b in boards
                 if b['arena'] == a and b['category'] == 'overall'), None)


def eligible(board, group=None):
    return sorted((r for r in board['rows'] if group is None
                   or (group == 'downloadable' and bool(r.get('availability')) and license_group(r['license']) in ('permissive','custom'))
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
        reason = ('Strongest eligible text rank.'
                  if arenas == TEXT else
                  'Strongest eligible agent rank.'
                  if arenas == AGENT else
                  'Search factuality proxy for grounded answers.'
                  if arenas == RAG else
                  'Leading published rank for this capability; test your own workload.')
        if fallback:
            reason = 'Document understanding proxy; no verified downloadable search-factuality pick.'
        if group == 'downloadable':
            reason += ' Model-family weights found; check hardware and terms.'
        if group == 'proprietary':
            reason += ' Check API access and cost.'
        card = {'id': key, 'title': title, 'reason': reason, 'model': None,
                'group': 'General AI' if arenas == TEXT else 'Agentic AI' if arenas == AGENT else
                'RAG & grounding' if arenas == RAG else 'Specialized tasks',
                'fallback': fallback}
        if board:
            card.update(arena=board['arena'], category=board['category'], score_type=board['score_type'], board_count=len(board['rows']))
        if rows:
            card['model'] = rows[0]
            card['tied'] = sum(r['rank'] == rows[0]['rank'] for r in rows)
        else:
            card['reason'] = 'No verified candidate in the checked models.'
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
