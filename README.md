# Competitor Blog & Topic Intelligence Monitor — Tesla CAD UK

Automated competitor blog monitoring and topic suggestion system for **Tesla CAD UK**, built with **Next.js** (Vercel-ready) + **GitHub Actions** daily automation + **Python CLI**.

## Repository Structure

- `competitor-dashboard/` — Next.js App Router web dashboard (deployable directly on Vercel)
  - Topic Suggestions board with status tracking (`Idea` / `Planned` / `Published`) & SEO brief prompt copy
  - Searchable Competitor Blogs feed with `NEW` post detection
  - Competitor Manager with one-click auto-discovery (`feed`, `sitemap`, `blog`, `LinkedIn`) and live **Scan All Now**
- `.github/workflows/competitor-scan.yml` — Runs daily at `03:00 UTC` (08:30 AM IST) and commits new blog discoveries automatically
- `competitor_monitor/` — Standalone zero-dependency Python CLI monitor (`monitor.py`) and Markdown/HTML report generator

## Deploy to Vercel (3 Steps)

1. Go to [vercel.com/new](https://vercel.com/new) and import `mepbimmodeling/competitor-monitor`.
2. Set **Root Directory** to `competitor-dashboard` and click **Deploy**.
3. *(Optional)* To persist UI edits (**Add Competitor**, **Topic Status**, **Scan Now**) directly back to GitHub from Vercel, add these Environment Variables in Vercel:
   - `GITHUB_TOKEN` (Fine-grained PAT with **Contents: Read and write** on this repository)
   - `GITHUB_REPO` = `mepbimmodeling/competitor-monitor`
   - `GITHUB_BRANCH` = `main`
   - `GITHUB_STORE_PATH` = `competitor-dashboard/data/store.json`
