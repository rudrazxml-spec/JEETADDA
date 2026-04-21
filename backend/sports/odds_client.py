"""
The Odds API client. https://the-odds-api.com
Free tier: 500 credits/month. Sports/events = 0 cost; odds = 1 per region; scores = 2.
"""

import logging
from decimal import Decimal
from typing import Any

import requests
from django.conf import settings

logger = logging.getLogger(__name__)

BASE_URL = 'https://api.the-odds-api.com/v4'

COMMON_REGION_FALLBACKS = [
    ['us'],
    ['uk'],
    ['eu'],
    ['au'],
    ['us', 'uk'],
]

COMMON_MARKET_FALLBACKS = [
    ['h2h', 'spreads', 'totals', 'btts', 'draw_no_bet', 'alternate_totals', 'alternate_spreads'],
    ['h2h', 'spreads', 'totals'],
    ['h2h', 'totals'],
    ['h2h'],
]


def _get_api_key() -> str | None:
    return getattr(settings, 'ODDS_API_KEY', None) or None


def _get_regions() -> list[str]:
    return getattr(settings, 'ODDS_API_REGIONS', ['us'])


def _get_markets() -> list[str]:
    return getattr(settings, 'ODDS_API_MARKETS', ['h2h', 'spreads', 'totals'])


def _get_house_edge() -> float:
    return getattr(settings, 'SPORTS_HOUSE_EDGE', 0.05)


def apply_house_edge(decimal_odds: float) -> Decimal:
    """Apply house edge to decimal odds. Returns worse odds for player."""
    edge = _get_house_edge()
    adjusted = decimal_odds * (1 - edge)
    return Decimal(str(round(adjusted, 2)))


def american_to_decimal(american: int | float) -> float:
    """Convert American odds to decimal."""
    if american >= 100:
        return 1 + american / 100
    elif american <= -100:
        return 1 + 100 / abs(american)
    return 1.0


def get_sports() -> list[dict[str, Any]]:
    """List in-season sports. Cost: 0 credits."""
    key = _get_api_key()
    if not key:
        return []
    try:
        r = requests.get(f'{BASE_URL}/sports/', params={'apiKey': key}, timeout=10)
        r.raise_for_status()
        return r.json()
    except requests.RequestException as e:
        logger.warning('Odds API get_sports failed: %s', e)
        return []


def get_events(sport_key: str) -> list[dict[str, Any]]:
    """List events for sport (no odds). Cost: 0 credits."""
    key = _get_api_key()
    if not key:
        return []
    try:
        r = requests.get(
            f'{BASE_URL}/sports/{sport_key}/events/',
            params={'apiKey': key},
            timeout=10,
        )
        r.raise_for_status()
        return r.json()
    except requests.RequestException as e:
        logger.warning('Odds API get_events failed: %s', e)
        return []


def get_odds(
    sport_key: str,
    regions: list[str] | None = None,
    markets: list[str] | None = None,
    odds_format: str = 'decimal',
) -> tuple[list[dict[str, Any]], int | None]:
    """
    Get events with odds. Returns (events, remaining_credits).
    Cost: 1 credit per region.
    """
    key = _get_api_key()
    if not key:
        return [], None
    region_candidates = [regions or _get_regions()] + [r for r in COMMON_REGION_FALLBACKS if r != (regions or _get_regions())]
    market_candidates = [markets or _get_markets()] + [m for m in COMMON_MARKET_FALLBACKS if m != (markets or _get_markets())]

    last_error: Exception | None = None
    for region_set in region_candidates:
        for market_set in market_candidates:
            try:
                r = requests.get(
                    f'{BASE_URL}/sports/{sport_key}/odds/',
                    params={
                        'apiKey': key,
                        'regions': ','.join(region_set),
                        'markets': ','.join(market_set),
                        'oddsFormat': odds_format,
                    },
                    timeout=15,
                )
                r.raise_for_status()
                data = r.json()
                remaining = r.headers.get('x-requests-remaining')

                has_bookmakers = any((event.get('bookmakers') or []) for event in data)
                if data and has_bookmakers:
                    return data, int(remaining) if remaining else None

                if data and market_set == ['h2h']:
                    return data, int(remaining) if remaining else None
            except requests.RequestException as e:
                last_error = e
                continue

    if last_error:
        logger.warning('Odds API get_odds failed after fallbacks: %s', last_error)
    return [], None


def get_event_odds(
    sport_key: str,
    event_id: str,
    regions: list[str] | None = None,
    markets: list[str] | None = None,
    odds_format: str = 'decimal',
) -> tuple[dict[str, Any] | None, int | None]:
    """
    Get odds for single event. Returns (event, remaining_credits).
    Cost: 1 per market per region.
    """
    key = _get_api_key()
    if not key:
        return None, None
    region_candidates = [regions or _get_regions()] + [r for r in COMMON_REGION_FALLBACKS if r != (regions or _get_regions())]
    market_candidates = [markets or _get_markets()] + [m for m in COMMON_MARKET_FALLBACKS if m != (markets or _get_markets())]

    last_error: Exception | None = None
    for region_set in region_candidates:
        for market_set in market_candidates:
            try:
                r = requests.get(
                    f'{BASE_URL}/sports/{sport_key}/events/{event_id}/odds/',
                    params={
                        'apiKey': key,
                        'regions': ','.join(region_set),
                        'markets': ','.join(market_set),
                        'oddsFormat': odds_format,
                    },
                    timeout=15,
                )
                r.raise_for_status()
                event = r.json()
                remaining = r.headers.get('x-requests-remaining')
                if event and event.get('bookmakers'):
                    return event, int(remaining) if remaining else None
                if event and market_set == ['h2h']:
                    return event, int(remaining) if remaining else None
            except requests.RequestException as e:
                last_error = e
                continue

    if last_error:
        logger.warning('Odds API get_event_odds failed after fallbacks: %s', last_error)
    return None, None


def search_events(q: str, limit: int = 20) -> list[dict[str, Any]]:
    """
    Search events by team/event name across in-season sports.
    Uses get_events (0 credits per sport). Returns up to `limit` matches.
    """
    key = _get_api_key()
    if not key or not (q or '').strip():
        return []
    q_lower = q.strip().lower()
    if len(q_lower) < 2:
        return []
    sports = get_sports()
    # Filter to main event sports (exclude outrights like super bowl winner)
    sport_keys = [
        s['key'] for s in sports
        if s.get('active') and not s.get('has_outrights', False)
    ][:15]  # Limit sports to avoid too many API calls
    results = []
    for sport_key in sport_keys:
        if len(results) >= limit:
            break
        try:
            events = get_events(sport_key)
            for ev in events:
                if len(results) >= limit:
                    break
                home = (ev.get('home_team') or '').lower()
                away = (ev.get('away_team') or '').lower()
                if q_lower in home or q_lower in away:
                    results.append({
                        'id': ev.get('id'),
                        'sport_key': sport_key,
                        'home_team': ev.get('home_team'),
                        'away_team': ev.get('away_team'),
                        'commence_time': ev.get('commence_time'),
                    })
        except Exception:
            continue
    return results[:limit]


def get_scores(
    sport_key: str,
    days_from: int = 1,
) -> tuple[list[dict[str, Any]], int | None]:
    """
    Get scores for completed/live games. Returns (events, remaining_credits).
    Cost: 2 if daysFrom specified, else 1.
    """
    key = _get_api_key()
    if not key:
        return [], None
    try:
        params = {'apiKey': key}
        if days_from:
            params['daysFrom'] = days_from
        r = requests.get(
            f'{BASE_URL}/sports/{sport_key}/scores/',
            params=params,
            timeout=15,
        )
        r.raise_for_status()
        remaining = r.headers.get('x-requests-remaining')
        return r.json(), int(remaining) if remaining else None
    except requests.RequestException as e:
        logger.warning('Odds API get_scores failed: %s', e)
        return [], None
