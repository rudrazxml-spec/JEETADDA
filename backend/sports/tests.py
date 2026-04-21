from django.test import TestCase

from .market_enrichment import enrich_event_markets


class TestMarketEnrichment(TestCase):
	def test_enrich_adds_all_sections_with_synthetic_markets(self):
		event = {
			'id': 'evt_1',
			'sport_key': 'cricket_ipl',
			'home_team': 'Royal Challengers Bangalore',
			'away_team': 'Sunrisers Hyderabad',
			'bookmakers': [
				{
					'key': 'draftkings',
					'title': 'DraftKings',
					'markets': [
						{
							'key': 'h2h',
							'outcomes': [
								{'name': 'Royal Challengers Bangalore', 'price': 1.8},
								{'name': 'Sunrisers Hyderabad', 'price': 2.05},
							],
						},
						{
							'key': 'totals',
							'outcomes': [
								{'name': 'Over', 'price': 1.9, 'point': 185.5},
								{'name': 'Under', 'price': 1.9, 'point': 185.5},
							],
						},
					],
				}
			],
		}

		enriched = enrich_event_markets(event)

		self.assertIn('market_sources', enriched)
		self.assertTrue(len(enriched['market_sources']) >= 2)

		best = next(source for source in enriched['market_sources'] if source['key'] == 'best')
		section_ids = [section['id'] for section in best['sections']]
		self.assertEqual(
			section_ids,
			['main', 'same_game_multi', 'overs', 'innings', 'players', 'specials'],
		)

		has_toss_market = any(
			market['key'] == 'static_toss_winner'
			for section in best['sections']
			for market in section['markets']
		)
		has_players_market = any(
			section['id'] == 'players' and len(section['markets']) > 0
			for section in best['sections']
		)

		self.assertTrue(has_toss_market)
		self.assertTrue(has_players_market)
