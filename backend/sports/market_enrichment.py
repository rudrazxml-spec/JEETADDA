from __future__ import annotations

from hashlib import md5
from typing import Any


SECTION_ORDER = [
    'main',
    'same_game_multi',
    'overs',
    'innings',
    'players',
    'specials',
]

SECTION_LABELS = {
    'main': 'Main',
    'same_game_multi': 'Same Game Multi',
    'overs': 'Overs',
    'innings': 'Innings',
    'players': 'Players',
    'specials': 'Specials',
}

MARKET_TITLES = {
    'h2h': 'Winner (Incl. Super Over)',
    'spreads': 'Spread',
    'totals': 'Match Total',
    'btts': 'Both Teams To Score',
    'draw_no_bet': 'Draw No Bet',
    'alternate_totals': 'Alternative Totals',
    'alternate_spreads': 'Alternative Spreads',
}


def _stable_float(seed: str, min_v: float, max_v: float) -> float:
    digest = md5(seed.encode('utf-8')).hexdigest()
    val = int(digest[:8], 16) / 0xFFFFFFFF
    return min_v + (max_v - min_v) * val


def _clamp(v: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, v))


def _round_odds(v: float) -> float:
    return round(_clamp(v, 1.01, 12.0), 2)


def _two_way_market(title: str, over_label: str, under_label: str, over_odds: float, under_odds: float, key: str) -> dict[str, Any]:
    return {
        'key': key,
        'title': title,
        'outcomes': [
            {'name': over_label, 'price': _round_odds(over_odds)},
            {'name': under_label, 'price': _round_odds(under_odds)},
        ],
    }


def _section_for_market_key(market_key: str) -> str:
    mk = (market_key or '').lower()
    if mk in {'h2h', 'btts', 'draw_no_bet'}:
        return 'main'
    if 'sgm' in mk or 'combo' in mk or 'multi' in mk:
        return 'same_game_multi'
    if 'player' in mk or 'batter' in mk or 'wicket' in mk or 'runs_' in mk:
        return 'players'
    if 'inning' in mk:
        return 'innings'
    if 'total' in mk or 'over' in mk:
        return 'overs'
    if mk in {'spreads', 'alternate_spreads'}:
        return 'innings'
    if mk in {'totals', 'alternate_totals'}:
        return 'overs'
    return 'specials'


def _title_for_market(market: dict[str, Any]) -> str:
    key = market.get('key') or ''
    return MARKET_TITLES.get(key, str(key).replace('_', ' ').title())


def _normalize_market(market: dict[str, Any]) -> dict[str, Any]:
    outcomes: list[dict[str, Any]] = []
    for outcome in market.get('outcomes', []) or []:
        try:
            price = float(outcome.get('price'))
        except (TypeError, ValueError):
            continue
        item = {
            'name': outcome.get('name') or 'Outcome',
            'price': _round_odds(price),
        }
        if outcome.get('point') is not None:
            try:
                item['point'] = float(outcome.get('point'))
            except (TypeError, ValueError):
                pass
        outcomes.append(item)
    return {
        'key': market.get('key') or 'market',
        'title': _title_for_market(market),
        'outcomes': outcomes,
    }


def _best_markets(bookmakers: list[dict[str, Any]]) -> list[dict[str, Any]]:
    market_map: dict[str, dict[str, Any]] = {}
    for bookmaker in bookmakers:
        for market in bookmaker.get('markets', []) or []:
            normalized = _normalize_market(market)
            mk = normalized['key']
            if mk not in market_map:
                market_map[mk] = {
                    'key': mk,
                    'title': normalized['title'],
                    'outcomes': {},
                }
            target = market_map[mk]['outcomes']
            for outcome in normalized['outcomes']:
                out_key = f"{outcome.get('name')}::{outcome.get('point', '')}"
                prev = target.get(out_key)
                if not prev or float(outcome['price']) > float(prev['price']):
                    target[out_key] = outcome
    merged: list[dict[str, Any]] = []
    for mk, market in market_map.items():
        merged.append(
            {
                'key': mk,
                'title': market['title'],
                'outcomes': list(market['outcomes'].values()),
            }
        )
    return merged


def _find_market(markets: list[dict[str, Any]], key: str) -> dict[str, Any] | None:
    for market in markets:
        if market.get('key') == key:
            return market
    return None


def _generate_synthetic_markets(event: dict[str, Any], source_key: str, markets: list[dict[str, Any]]) -> list[dict[str, Any]]:
    event_id = str(event.get('id') or 'event')
    home_team = event.get('home_team') or 'Home Team'
    away_team = event.get('away_team') or 'Away Team'

    synthetic: list[dict[str, Any]] = []

    h2h = _find_market(markets, 'h2h')
    totals = _find_market(markets, 'totals')

    home_fav_odds = 1.95
    away_fav_odds = 1.95
    if h2h and h2h.get('outcomes'):
        for o in h2h['outcomes']:
            if o.get('name') == home_team:
                home_fav_odds = float(o['price'])
            elif o.get('name') == away_team:
                away_fav_odds = float(o['price'])

    toss_home = _round_odds(_stable_float(f'{event_id}:{source_key}:toss:home', 1.7, 2.25))
    toss_away = _round_odds(_stable_float(f'{event_id}:{source_key}:toss:away', 1.7, 2.25))
    synthetic.append(
        {
            'key': 'static_toss_winner',
            'title': 'Which Team Wins the Coin Toss',
            'outcomes': [
                {'name': home_team, 'price': toss_home},
                {'name': away_team, 'price': toss_away},
            ],
        }
    )

    toss_and_match_home = _round_odds(home_fav_odds + _stable_float(f'{event_id}:{source_key}:tm:home', 0.9, 1.7))
    toss_and_match_neither = _round_odds(_stable_float(f'{event_id}:{source_key}:tm:neither', 1.75, 2.35))
    toss_and_match_away = _round_odds(away_fav_odds + _stable_float(f'{event_id}:{source_key}:tm:away', 0.9, 1.7))
    synthetic.append(
        {
            'key': 'static_toss_and_match',
            'title': 'Which Team Wins the Coin Toss and The Match',
            'outcomes': [
                {'name': home_team, 'price': toss_and_match_home},
                {'name': 'Neither', 'price': toss_and_match_neither},
                {'name': away_team, 'price': toss_and_match_away},
            ],
        }
    )

    base_total = 180.5
    if totals and totals.get('outcomes'):
        points = [float(o.get('point')) for o in totals['outcomes'] if o.get('point') is not None]
        if points:
            base_total = float(sum(points) / len(points))

    home_total_line = round(base_total * _stable_float(f'{event_id}:{source_key}:home_innings', 0.95, 1.06), 1)
    away_total_line = round(base_total * _stable_float(f'{event_id}:{source_key}:away_innings', 0.93, 1.04), 1)

    home_over = _round_odds(_stable_float(f'{event_id}:{source_key}:home_over', 1.72, 2.08))
    away_over = _round_odds(_stable_float(f'{event_id}:{source_key}:away_over', 1.72, 2.08))
    synthetic.append(
        _two_way_market(
            f'1st Innings - {home_team} total',
            f'Over {home_total_line}',
            f'Under {home_total_line}',
            home_over,
            3.85 - home_over,
            'static_home_innings_total',
        )
    )
    synthetic.append(
        _two_way_market(
            f'1st Innings - {away_team} total',
            f'Over {away_total_line}',
            f'Under {away_total_line}',
            away_over,
            3.85 - away_over,
            'static_away_innings_total',
        )
    )

    over_10_line = round(base_total * _stable_float(f'{event_id}:{source_key}:o10', 0.45, 0.6), 1)
    synthetic.append(
        {
            'key': 'static_overs_0_10_total',
            'title': f'1st innings overs 0 to 10 - {home_team} total',
            'outcomes': [
                {'name': f'Over {over_10_line}', 'price': _round_odds(_stable_float(f'{event_id}:{source_key}:o10_over', 1.45, 2.2))},
                {'name': f'Under {over_10_line}', 'price': _round_odds(_stable_float(f'{event_id}:{source_key}:o10_under', 1.45, 2.2))},
                {'name': f'Over {round(over_10_line + 5, 1)}', 'price': _round_odds(_stable_float(f'{event_id}:{source_key}:o10_over2', 1.45, 2.35))},
                {'name': f'Under {round(over_10_line + 5, 1)}', 'price': _round_odds(_stable_float(f'{event_id}:{source_key}:o10_under2', 1.45, 2.35))},
            ],
        }
    )

    for over_no in range(1, 5):
        yes_odds = _round_odds(_stable_float(f'{event_id}:{source_key}:dismiss:{over_no}:yes', 3.3, 4.25))
        no_odds = _round_odds(_stable_float(f'{event_id}:{source_key}:dismiss:{over_no}:no', 1.1, 1.35))
        synthetic.append(
            _two_way_market(
                f'1st Innings Over {over_no} - {home_team} Dismissal',
                'Yes',
                'No',
                yes_odds,
                no_odds,
                f'static_dismissal_over_{over_no}',
            )
        )

    player_names = [
        f'{home_team.split()[0]}, Top Batter Total',
        f'{away_team.split()[0]}, Top Batter Total',
        'Top Batter Total',
    ]
    for i, label in enumerate(player_names, start=1):
        line = round(_stable_float(f'{event_id}:{source_key}:player:{i}:line', 12.5, 42.5), 1)
        over_price = _round_odds(_stable_float(f'{event_id}:{source_key}:player:{i}:over', 1.65, 2.25))
        synthetic.append(
            _two_way_market(
                label,
                f'Over {line}',
                f'Under {line}',
                over_price,
                3.9 - over_price,
                f'static_player_total_{i}',
            )
        )

    synthetic.append(
        _two_way_market(
            'Total Run Outs',
            'Over 0.5',
            'Under 0.5',
            _round_odds(_stable_float(f'{event_id}:{source_key}:runouts:over', 1.55, 2.05)),
            _round_odds(_stable_float(f'{event_id}:{source_key}:runouts:under', 1.55, 2.05)),
            'static_total_run_outs',
        )
    )
    synthetic.append(
        _two_way_market(
            'Total Extras',
            'Over 17.5',
            'Under 17.5',
            _round_odds(_stable_float(f'{event_id}:{source_key}:extras:over', 1.55, 2.25)),
            _round_odds(_stable_float(f'{event_id}:{source_key}:extras:under', 1.55, 2.25)),
            'static_total_extras',
        )
    )

    synthetic.append(
        {
            'key': 'static_same_game_multi',
            'title': 'Same Game Multi Boost',
            'outcomes': [
                {'name': f'{home_team} + Over {home_total_line}', 'price': _round_odds(_stable_float(f'{event_id}:{source_key}:sgm:1', 2.6, 4.3))},
                {'name': f'{away_team} + Over {away_total_line}', 'price': _round_odds(_stable_float(f'{event_id}:{source_key}:sgm:2', 2.6, 4.3))},
                {'name': f'{home_team} + Toss Winner', 'price': _round_odds(_stable_float(f'{event_id}:{source_key}:sgm:3', 2.2, 3.8))},
            ],
        }
    )

    # Additional overs ladders for richer market depth
    for band_idx, (start_over, end_over) in enumerate([(1, 6), (7, 10), (11, 15), (16, 20)], start=1):
        ladder_base = round(base_total * _stable_float(f'{event_id}:{source_key}:band:{band_idx}', 0.18, 0.34), 1)
        synthetic.append(
            {
                'key': f'static_overs_band_{start_over}_{end_over}',
                'title': f'Innings Overs {start_over}-{end_over} Total',
                'outcomes': [
                    {
                        'name': f'Over {ladder_base}',
                        'price': _round_odds(_stable_float(f'{event_id}:{source_key}:band:{band_idx}:over', 1.55, 2.25)),
                    },
                    {
                        'name': f'Under {ladder_base}',
                        'price': _round_odds(_stable_float(f'{event_id}:{source_key}:band:{band_idx}:under', 1.55, 2.25)),
                    },
                    {
                        'name': f'Over {round(ladder_base + 4.5, 1)}',
                        'price': _round_odds(_stable_float(f'{event_id}:{source_key}:band:{band_idx}:over2', 1.6, 2.4)),
                    },
                    {
                        'name': f'Under {round(ladder_base + 4.5, 1)}',
                        'price': _round_odds(_stable_float(f'{event_id}:{source_key}:band:{band_idx}:under2', 1.6, 2.4)),
                    },
                ],
            }
        )

    # More innings-centric markets
    synthetic.append(
        {
            'key': 'static_innings_opening_partnership',
            'title': f'{home_team} Opening Partnership',
            'outcomes': [
                {'name': 'Over 25.5', 'price': _round_odds(_stable_float(f'{event_id}:{source_key}:open_pair:o1', 1.55, 2.2))},
                {'name': 'Under 25.5', 'price': _round_odds(_stable_float(f'{event_id}:{source_key}:open_pair:u1', 1.55, 2.2))},
                {'name': 'Over 35.5', 'price': _round_odds(_stable_float(f'{event_id}:{source_key}:open_pair:o2', 1.75, 2.6))},
                {'name': 'Under 35.5', 'price': _round_odds(_stable_float(f'{event_id}:{source_key}:open_pair:u2', 1.75, 2.6))},
            ],
        }
    )
    synthetic.append(
        {
            'key': 'static_innings_first_boundary',
            'title': 'First Boundary Type',
            'outcomes': [
                {'name': 'Four', 'price': _round_odds(_stable_float(f'{event_id}:{source_key}:boundary:4', 1.6, 2.1))},
                {'name': 'Six', 'price': _round_odds(_stable_float(f'{event_id}:{source_key}:boundary:6', 2.0, 3.2))},
                {'name': 'No Boundary in 1st Over', 'price': _round_odds(_stable_float(f'{event_id}:{source_key}:boundary:none', 3.2, 5.2))},
            ],
        }
    )

    # Extra player markets
    for idx, label in enumerate(['Top Batter', 'Top Bowler', 'Most Sixes', 'Most Fours'], start=1):
        line = round(_stable_float(f'{event_id}:{source_key}:{label}:line', 1.5, 44.5), 1)
        synthetic.append(
            {
                'key': f'static_player_market_{idx}',
                'title': f'{label} - Performance Line',
                'outcomes': [
                    {'name': f'Over {line}', 'price': _round_odds(_stable_float(f'{event_id}:{source_key}:{label}:over', 1.6, 2.3))},
                    {'name': f'Under {line}', 'price': _round_odds(_stable_float(f'{event_id}:{source_key}:{label}:under', 1.6, 2.3))},
                ],
            }
        )

    # Extra specials markets
    synthetic.append(
        {
            'key': 'static_special_highest_over',
            'title': 'Highest Scoring Over',
            'outcomes': [
                {'name': 'Powerplay Overs', 'price': _round_odds(_stable_float(f'{event_id}:{source_key}:high_over:pp', 1.8, 2.8))},
                {'name': 'Middle Overs', 'price': _round_odds(_stable_float(f'{event_id}:{source_key}:high_over:mid', 2.1, 3.2))},
                {'name': 'Death Overs', 'price': _round_odds(_stable_float(f'{event_id}:{source_key}:high_over:death', 1.9, 2.9))},
            ],
        }
    )
    synthetic.append(
        {
            'key': 'static_special_team_to_50',
            'title': 'Team To Reach 50 First',
            'outcomes': [
                {'name': home_team, 'price': _round_odds(_stable_float(f'{event_id}:{source_key}:to50:home', 1.7, 2.3))},
                {'name': away_team, 'price': _round_odds(_stable_float(f'{event_id}:{source_key}:to50:away', 1.7, 2.3))},
            ],
        }
    )

    # More SGM combinations
    synthetic.append(
        {
            'key': 'static_same_game_multi_plus',
            'title': 'Same Game Multi Builder',
            'outcomes': [
                {'name': f'{home_team} + Over {round(base_total + 8.5, 1)}', 'price': _round_odds(_stable_float(f'{event_id}:{source_key}:sgmplus:1', 3.2, 5.4))},
                {'name': f'{away_team} + Under {round(base_total + 8.5, 1)}', 'price': _round_odds(_stable_float(f'{event_id}:{source_key}:sgmplus:2', 3.2, 5.4))},
                {'name': f'{home_team} + Most Sixes + Toss', 'price': _round_odds(_stable_float(f'{event_id}:{source_key}:sgmplus:3', 3.4, 6.2))},
                {'name': f'{away_team} + Most Fours + Toss', 'price': _round_odds(_stable_float(f'{event_id}:{source_key}:sgmplus:4', 3.4, 6.2))},
            ],
        }
    )

    return synthetic


def _build_sections(markets: list[dict[str, Any]]) -> list[dict[str, Any]]:
    grouped: dict[str, list[dict[str, Any]]] = {k: [] for k in SECTION_ORDER}
    for market in markets:
        section = _section_for_market_key(str(market.get('key') or ''))
        grouped.setdefault(section, []).append(market)
    return [
        {
            'id': section,
            'label': SECTION_LABELS[section],
            'markets': grouped.get(section, []),
        }
        for section in SECTION_ORDER
    ]


def enrich_event_markets(event: dict[str, Any]) -> dict[str, Any]:
    bookmakers: list[dict[str, Any]] = event.get('bookmakers') or []

    source_markets: list[dict[str, Any]] = []

    best_base_markets = _best_markets(bookmakers)
    best_combined = best_base_markets + _generate_synthetic_markets(event, 'best', best_base_markets)
    source_markets.append(
        {
            'key': 'best',
            'title': 'Best Odds',
            'sections': _build_sections(best_combined),
        }
    )

    for bookmaker in bookmakers:
        normalized = [_normalize_market(m) for m in bookmaker.get('markets', []) or []]
        combined = normalized + _generate_synthetic_markets(event, str(bookmaker.get('key') or 'bookmaker'), normalized)
        source_markets.append(
            {
                'key': bookmaker.get('key') or 'bookmaker',
                'title': bookmaker.get('title') or 'Bookmaker',
                'sections': _build_sections(combined),
            }
        )

    event['market_sources'] = source_markets
    if source_markets:
        event['market_sections'] = source_markets[0]['sections']
    else:
        event['market_sections'] = _build_sections([])
    return event
