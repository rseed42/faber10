import unittest
from scripts.update_data import build_history


class StrategyTests(unittest.TestCase):
    def fixture(self, values):
        dates = [f'{2019 + (7+i)//12}-{(7+i)%12+1:02d}-28' for i in range(len(values))]
        return dict(zip(dates, values)), dates

    def test_ten_month_window_and_transition(self):
        closes, dates = self.fixture([100]*9 + [110, 80])
        rows = build_history(closes, dates, '2020-07-01')
        self.assertIsNone(rows[8]['sma'])
        self.assertEqual(rows[9]['sma'], 101)
        self.assertEqual(rows[9]['signal'], 'invested')
        self.assertEqual(rows[10]['sma'], 99)
        self.assertEqual(rows[10]['signal'], 'cash')

    def test_incomplete_month_excluded(self):
        closes, dates = self.fixture([100]*10 + [500])
        rows = build_history(closes, dates, '2020-06-29')
        self.assertEqual(len(rows), 10)

    def test_missing_final_session_rejected(self):
        closes, dates = self.fixture([100]*10)
        del closes[dates[-1]]
        with self.assertRaises(ValueError):
            build_history(closes, dates, '2020-06-01')

    def test_missing_final_session_uses_estimate(self):
        closes, dates = self.fixture([100]*9 + [110])
        closes[dates[-1]] = float('nan')
        rows = build_history(closes, dates, '2020-06-01', {dates[-1]: 120.0})
        self.assertEqual(rows[-1]['close'], 120.0)
        self.assertTrue(rows[-1]['estimated'])
        self.assertNotIn('estimated', rows[-2])
        closes[dates[-1]] = 110.0
        rows = build_history(closes, dates, '2020-06-01', {dates[-1]: 120.0})
        self.assertEqual(rows[-1]['close'], 110.0)
        self.assertNotIn('estimated', rows[-1])

    def test_equality_retains_position(self):
        closes, dates = self.fixture([100]*10)
        self.assertEqual(build_history(closes, dates, '2020-06-01')[-1]['signal'], 'cash')
        closes, dates = self.fixture([100]*9 + [110]*11)
        self.assertEqual(build_history(closes, dates, '2021-05-01')[-1]['signal'], 'invested')

    def test_real_calendar_weekend_and_holiday_month_ends(self):
        import exchange_calendars as xcals
        calendar = xcals.get_calendar('XETR', start='2019-08-01', end='2024-04-02')
        dates = [d.strftime('%Y-%m-%d') for d in calendar.sessions]
        closes = dict.fromkeys(dates, 100.0)
        rows = build_history(closes, dates, '2024-04-01')
        # March ended on Sunday; Good Friday was also a market holiday.
        self.assertEqual(rows[-1]['date'], '2024-03-28')
        self.assertEqual(rows[-1]['month'], '2024-03')
        closes.pop('2024-03-28')
        with self.assertRaises(ValueError):
            build_history(closes, dates, '2024-04-01')

    def test_invalid_price_rejected(self):
        for invalid in [float('nan'), float('inf'), 0, -1]:
            closes, dates = self.fixture([100]*9 + [invalid])
            with self.assertRaises(ValueError):
                build_history(closes, dates, '2020-06-01')


if __name__ == '__main__':
    unittest.main()
