# Competitor Topic Intelligence Dashboard (Tesla CAD UK)

A Next.js dashboard ready for **GitHub + Vercel** hosting that monitors competitor BIM/CAD blogs, detects newly published posts automatically, and suggests UK-focused blog topics.

## Run Locally

```bash
cd competitor-dashboard
npm install
npm run dev
```

Open `http://localhost:3000`. All changes (Add Competitor, Scan Now, Topic Status) save directly to `data/store.json`.

## Host on Vercel + Manage via GitHub

1. **Push this repository to GitHub** (`main` branch).
2. **Import into Vercel**:
   - In Vercel project settings, set **Root Directory** to `competitor-dashboard`.
   - Deploy! Your dashboard immediately loads all seeded competitors & articles, and **Scan All Now** works live.
3. **Automatic Daily Scans (Zero Manual Effort)**:
   - `.github/workflows/competitor-scan.yml` runs every day at **03:00 UTC (08:30 AM IST)**, updates `competitor-dashboard/data/store.json`, and pushes to GitHub — Vercel automatically deploys the fresh data.
4. **Optional — Persist "Add Competitor" & Topic Status from Vercel UI directly to GitHub**:
   - Add these Environment Variables in Vercel → Project Settings → Environment Variables:
     - `GITHUB_TOKEN`: Fine-grained GitHub PAT with **Contents: Read and write** on your repo
     - `GITHUB_REPO`: `your-org/your-repo`
     - `GITHUB_BRANCH`: `main`
     - `GITHUB_STORE_PATH`: `competitor-dashboard/data/store.json`
