# Competitor Blog & Topic Monitor

Tracks your BIM/CAD competitors' latest published blogs, detects newly published posts on every run, and generates prioritized topic suggestions tailored to **Tesla CAD UK**.

## Quick Start

```powershell
python competitor_monitor/monitor.py
```

Outputs:
- `competitor_monitor/reports/latest_report.md` — Clean Markdown report with topic ideas & competitor links
- `competitor_monitor/reports/latest_report.html` — Interactive HTML dashboard (open in any browser, searchable)
- `competitor_monitor/state.db` — SQLite history used to highlight **only newly published posts** on subsequent runs

## Add a New Competitor

```powershell
python competitor_monitor/monitor.py --add-competitor https://example.com/ --name "Example BIM"
```

This automatically probes `/feed/`, `/blogs/feed/`, `sitemap_index.xml`, `sitemap.xml`, `/blog/`, and homepage LinkedIn links, then saves the entry to `competitor_monitor/competitors.json`.

## Useful Options

- `--limit 10` — Fetch up to 10 recent posts per competitor (default: `8`)
- `--days 90` — Focus topic suggestions on posts published in the last 90 days (default: `120`)
- `--no-linkedin-discover` — Skip homepage LinkedIn link discovery

## Note on LinkedIn Articles

LinkedIn does not provide public RSS feeds and blocks unauthenticated scraping. `monitor.py` extracts each competitor's official LinkedIn company page URL from their website so you can review LinkedIn articles directly or via interactive web search alongside automated website blog tracking.
