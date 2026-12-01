"""Publish completed, calendar-verified VWCE monthly closes. Fail closed on gaps."""
import json
import math
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo


def valid(value):
    return value is not None and math.isfinite(value) and value > 0


def build_history(closes, session_dates, today, estimates={}):
    months = {}
    for day in session_dates:
        if day[:7] < today[:7]:
            months[day[:7]] = max(day, months.get(day[:7], day))
    points = []
    previous = 'cash'
    for month, day in sorted(months.items()):
        if day < '2019-08-01':  # First full month after VWCE's launch.
            continue
        value = closes.get(day)
        estimated = not valid(value)
        if estimated:
            value = estimates.get(day)
        if not valid(value):
            raise ValueError(f'Missing or invalid final Xetra session: {day}')
        points.append({'month': month, 'date': day, 'close': float(value), 'sma': None, 'signal': None})
        if estimated:
            points[-1]['estimated'] = True
        if len(points) >= 10:
            sma = math.fsum(p['close'] for p in points[-10:]) / 10
            signal = 'invested' if value > sma else 'cash' if value < sma else previous
            points[-1].update(sma=sma, signal=signal)
            previous = signal
    if len(points) < 10:
        raise ValueError('At least 10 completed months are required')
    return points


def main():
    import exchange_calendars as xcals
    import yfinance as yf
    now = datetime.now(ZoneInfo('Europe/Berlin'))
    today = now.date().isoformat()
    yf.set_tz_cache_location('/tmp/faber10-yfinance')
    frame = yf.download('VWCE.DE', start='2019-07-01', end=today,
                        auto_adjust=True, progress=False, multi_level_index=False)
    if frame is None or frame.empty:
        raise ValueError('Yahoo returned no data; existing file was preserved')
    closes = {d.strftime('%Y-%m-%d'): float(v) for d, v in frame['Close'].items()}
    calendar = xcals.get_calendar('XETR', start='2019-07-01', end=today)
    sessions = [d.strftime('%Y-%m-%d') for d in calendar.sessions]
    hourly = yf.Ticker('VWCE.DE').history(period='1mo', interval='60m')['Close'].dropna()
    estimates = {d.strftime('%Y-%m-%d'): float(v) for d, v in hourly.groupby(hourly.index.date).last().items()}
    history = build_history(closes, sessions, today, estimates)
    result = {'schemaVersion': 1, 'ticker': 'VWCE.DE', 'currency': 'EUR',
              'exchange': 'Xetra', 'priceBasis': 'Adjusted close',
              'updatedAt': now.isoformat(), 'source': 'Yahoo Finance via yfinance',
              'history': history}
    path = Path(__file__).resolve().parents[1] / 'docs/data/vwce.json'
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix('.tmp')
    temp.write_text(json.dumps(result, indent=2, allow_nan=False) + '\n')
    temp.replace(path)
    print(f'Published {len(history)} months; latest: {history[-1]}')


if __name__ == '__main__':
    main()
