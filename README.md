# FABER 10 · VWCE

Buildless JavaScript dashboard for VWCE.DE (Xetra, EUR), hosted on GitHub Pages. Python fetches adjusted daily closes through yfinance and publishes only verified completed months.

## Run locally

```sh
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python scripts/update_data.py
.venv/bin/python -m unittest discover -s tests -v
python3 -m http.server 8000 --directory docs
```

Open http://localhost:8000. No JavaScript build, API keys, backend, or browser-side Yahoo requests.

## GitHub Pages

In repository **Settings → Pages → Build and deployment**, select **GitHub Actions**. Push to `main` or run **Update signal and publish** manually. The workflow validates calculations, fetches current data, and deploys `docs`. Generated data is included in the Pages artifact; scheduled updates do not create commits. The checked-in JSON is the initial snapshot for local use.

The scheduled workflow runs at 06:17 UTC on days 1–7, so the prior calendar month is complete and delayed data can be retried. It also runs on every main-branch push. GitHub schedules can be delayed, and scheduled workflows in inactive public repositories may be disabled after 60 days; monitor Actions and re-enable as needed. Failed fetches/validation stop deployment and preserve the last deployed site; the browser marks outdated signal months as pending. No trades are executed.

## Exact calculation

- First full month: August 2019. July 2019 (launch month) is excluded.
- Use the last **Xetra trading session** of each completed calendar month, verified against `exchange-calendars` (`XETR`). A missing final-session close or invalid price aborts publication.
- Use Yahoo's adjusted close (`auto_adjust=True`). VWCE accumulates income; adjusted history also accounts for splits. Historical vendor corrections can revise earlier signals.
- SMA is the arithmetic mean of the last 10 monthly closes, including the signal month, at full source precision. Display values alone are rounded.
- Above SMA: hold/add; below SMA: sell/cash; equality: retain previous position (initially cash). There are no signals during the first nine months.
- Signal is available only after month-end; any resulting trade is made afterwards at the available market price, not retrospectively at the month-end close.
- Contributions, broker fees, taxes, cash instrument choice, and execution are outside scope.

Sources: [Meb Faber model](https://mebfaber.com/timing-model/), [yfinance download API](https://ranaroussi.github.io/yfinance/reference/api/yfinance.download.html), [VWCE.DE](https://finance.yahoo.com/quote/VWCE.DE/).
