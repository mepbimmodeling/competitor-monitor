import fs from "node:fs/promises";
import path from "node:path";
import * as cheerio from "cheerio";
import { XMLParser } from "fast-xml-parser";

const STORE_PATH = path.resolve(process.cwd(), "data", "store.json");
const LIMIT = Number(process.env.SCAN_LIMIT || 8);

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
};

const CLUSTERS = [
  { name: "Scan to BIM & Point Cloud", keywords: ["scan to bim", "scan-to-bim", "point cloud", "laser scanning", "lidar", "as-built", "as built", "reality capture", "e57", "rcp"] },
  { name: "MEP Coordination & Clash Detection", keywords: ["mep", "mepf", "clash detection", "navisworks", "hvac", "plumbing", "piping", "sloped pipe", "electrical", "fire protection", "ductwork", "coordination"] },
  { name: "AI, Automation & Dynamo in BIM", keywords: ["artificial intelligence", "ai", "automation", "generative", "dynamo", "script", "machine learning", "copilot", "parametric"] },
  { name: "Data Centers, Healthcare & Mission-Critical BIM", keywords: ["data center", "data centre", "healthcare", "hospital", "cleanroom", "industrial", "mission critical", "semiconductor", "pharma", "warehouse"] },
  { name: "Structural BIM, Steel Detailing & Fabrication", keywords: ["structural", "steel", "rebar", "tekla", "lod 400", "lod 350", "shop drawing", "fabrication", "light gauge", "truss", "framing", "precast"] },
  { name: "Digital Twins, 4D/5D BIM & Facility Management", keywords: ["digital twin", "facility management", "cobie", "4d", "5d", "6d", "asset management", "lifecycle", "iot", "twin", "lod 500"] },
  { name: "CAD to BIM, Construction Docs & Outsourcing", keywords: ["cad to bim", "pdf to bim", "drafting", "construction document", "cd set", "permit", "outsourc", "millwork", "revit family", "families", "2d to 3d", "cost", "roi"] },
  { name: "Standards, Compliance & Sustainability", keywords: ["iso 19650", "bep", "execution plan", "compliance", "regulation", "sustainability", "net zero", "carbon", "energy", "green", "modular", "prefab", "dfma", "ifc", "openbim"] },
];

const xmlParser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_", trimValues: true });
const asArray = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
const textVal = (n) => (typeof n === "string" || typeof n === "number" ? String(n) : n && typeof n === "object" && "#text" in n ? String(n["#text"] ?? "") : "");

function stripHtml(raw, maxLen = 360) {
  if (!raw) return "";
  const $ = cheerio.load(raw);
  $("script, style").remove();
  const clean = $.text().replace(/\s+/g, " ").trim();
  return clean.length <= maxLen ? clean : clean.slice(0, maxLen - 1).replace(/\s+\S*$/, "") + "…";
}

function normalizeDate(raw) {
  if (!raw) return "";
  const t = Date.parse(String(raw).trim());
  if (!Number.isNaN(t)) return new Date(t).toISOString().replace(/\.\d{3}Z$/, "Z");
  const m = String(raw).match(/(\d{4}-\d{2}-\d{2})/);
  return m ? `${m[1]}T00:00:00Z` : "";
}

function classifyTopic(title, summary, categories) {
  const titleL = title.toLowerCase();
  const bodyL = `${summary} ${categories.join(" ")}`.toLowerCase();
  let best = "General BIM & AEC Insights";
  let bestScore = 0;
  for (const c of CLUSTERS) {
    let score = 0;
    for (const kw of c.keywords) {
      const re = new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
      if (re.test(titleL)) score += 3;
      else if (re.test(bodyL)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = c.name;
    }
  }
  return best;
}

async function fetchText(url, timeoutMs = 12000) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: HEADERS, signal: ac.signal, redirect: "follow" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

function cleanArticleUrl(raw) {
  const trimmed = String(raw || "").trim();
  try {
    const u = new URL(trimmed);
    u.hash = "";
    for (const key of Array.from(u.searchParams.keys())) {
      if (key.toLowerCase().startsWith("utm_")) u.searchParams.delete(key);
    }
    return u.toString();
  } catch {
    return trimmed.split("#")[0];
  }
}

function defaultLinkedInQuery(comp) {
  let host = "";
  try {
    host = new URL(comp.site_url).host.replace(/^www\./, "");
  } catch {}
  const cleanName = String(comp.name || "").replace(/\([^)]*\)/g, "").trim();
  const terms = [cleanName, host].filter((t) => t.length >= 3).map((t) => `"${t}"`);
  return terms.length > 0 ? `site:linkedin.com/pulse (${terms.join(" OR ")})` : "";
}

async function fetchLinkedInPulseArticles(comp, nowIso) {
  const query = (comp.linkedin_query || defaultLinkedInQuery(comp)).trim();
  if (!query) return [];
  const rssUrl =
    "https://news.google.com/rss/search?q=" +
    encodeURIComponent(query) +
    "&hl=en-US&gl=US&ceid=US:en";
  try {
    const xml = await fetchText(rssUrl, 10000);
    const doc = xmlParser.parse(xml.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, ""));
    const items = asArray(doc?.rss?.channel?.item);
    const parsed = [];
    for (const item of items) {
      const title = stripHtml(textVal(item.title), 220).replace(/\s*[-|]\s*LinkedIn$/i, "").trim();
      const url = cleanArticleUrl(textVal(item.link));
      const published_at = normalizeDate(textVal(item.pubDate));
      const summary = stripHtml(textVal(item.description));
      if (!title || !url) continue;
      if (published_at && published_at < "2025-01-01T00:00:00Z") continue;
      parsed.push({
        url,
        competitor_id: comp.id,
        competitor_name: comp.name,
        title,
        published_at,
        discovered_at: nowIso,
        source_type: "linkedin",
        categories: ["LinkedIn Article"],
        summary,
        topic_cluster: classifyTopic(title, summary, ["LinkedIn"]),
      });
    }
    parsed.sort((a, b) => (b.published_at || "").localeCompare(a.published_at || ""));
    return parsed.slice(0, Math.min(LIMIT, 5));
  } catch {
    return [];
  }
}

async function scanCompetitor(comp, nowIso) {
  const scanSite = async () => {
    if (comp.feed_url) {
      try {
        const xml = await fetchText(comp.feed_url);
        const doc = xmlParser.parse(xml.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, ""));
        const items = asArray(doc?.rss?.channel?.item);
        if (items.length > 0) {
          return {
            articles: items.slice(0, LIMIT).map((item) => {
              const title = stripHtml(textVal(item.title), 200);
              const url = cleanArticleUrl(textVal(item.link));
              const published_at = normalizeDate(textVal(item.pubDate) || textVal(item["dc:date"]));
              const categories = asArray(item.category).map((c) => stripHtml(textVal(c), 60)).filter(Boolean);
              const summary = stripHtml(textVal(item.description) || textVal(item["content:encoded"]));
              return {
                url,
                competitor_id: comp.id,
                competitor_name: comp.name,
                title,
                published_at,
                discovered_at: nowIso,
                source_type: "rss",
                categories,
                summary,
                topic_cluster: classifyTopic(title, summary, categories),
              };
            }).filter((a) => a.title && a.url),
            error: null,
          };
        }
      } catch (err) {
        if (!comp.blog_url && !comp.sitemap_url) {
          return { articles: [], error: err instanceof Error ? err.message : String(err) };
        }
      }
    }

    // Blog + sitemap fallback
    try {
      const siteUrl = comp.site_url.replace(/\/$/, "");
      const blogUrl = comp.blog_url || `${siteUrl}/blog/`;
      const marker = (comp.article_url_contains || "/blog/").replace(/\/$/, "").toLowerCase();
      const host = new URL(siteUrl).host;
      const links = [];

      const blogHtml = await fetchText(blogUrl);
      const $ = cheerio.load(blogHtml);
      $("a[href]").each((_, el) => {
        const href = $(el).attr("href");
        if (!href) return;
        try {
          const abs = new URL(href, blogUrl);
          abs.hash = "";
          abs.search = "";
          const clean = abs.toString();
          const norm = clean.replace(/\/$/, "").toLowerCase();
          if (abs.host === host && norm.includes(marker) && !norm.endsWith(marker) && !/\.(jpg|jpeg|png|webp|svg|css|js|pdf)$|\/page\/\d+$/i.test(norm)) {
            if (!links.includes(clean)) links.push(clean);
          }
        } catch {}
      });

      const settled = await Promise.allSettled(
        links.slice(0, LIMIT).map(async (artUrl) => {
          const html = await fetchText(artUrl, 10000);
          const $p = cheerio.load(html);
          const title = stripHtml($p('meta[property="og:title"]').attr("content") || $p("h1").first().text() || $p("title").text() || "", 200);
          const summary = stripHtml($p('meta[name="description"]').attr("content") || $p('meta[property="og:description"]').attr("content") || "");
          let pubRaw = $p('meta[property="article:published_time"]').attr("content") || $p("time[datetime]").first().attr("datetime") || "";
          if (!pubRaw) {
            const m = html.match(/"datePublished"\s*:\s*"([^"]+)"/i);
            if (m) pubRaw = m[1];
          }
          if (!title) return null;
          return {
            url: artUrl,
            competitor_id: comp.id,
            competitor_name: comp.name,
            title,
            published_at: normalizeDate(pubRaw),
            discovered_at: nowIso,
            source_type: "sitemap+blog",
            categories: [],
            summary,
            topic_cluster: classifyTopic(title, summary, []),
          };
        }),
      );

      return {
        articles: settled.filter((r) => r.status === "fulfilled" && r.value).map((r) => r.value),
        error: null,
      };
    } catch (err) {
      return { articles: [], error: err instanceof Error ? err.message : String(err) };
    }
  };

  const [siteRes, liArticles] = await Promise.all([
    scanSite(),
    fetchLinkedInPulseArticles(comp, nowIso),
  ]);

  return {
    articles: [...siteRes.articles, ...liArticles],
    error: siteRes.error,
  };
}

async function main() {
  const store = JSON.parse(await fs.readFile(STORE_PATH, "utf-8"));
  const nowIso = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  const existing = new Map(store.articles.map((a) => [a.url, { ...a, is_new_in_last_run: false }]));

  let totalFetched = 0;
  let newArticles = 0;
  const errors = [];

  for (const comp of store.competitors.filter((c) => c.enabled !== false)) {
    console.log(`Scanning ${comp.name}...`);
    const res = await scanCompetitor(comp, nowIso);
    comp.last_scanned_at = nowIso;
    comp.last_error = res.error;
    if (res.error) errors.push({ competitor: comp.name, error: res.error });
    totalFetched += res.articles.length;

    for (const art of res.articles) {
      if (!existing.has(art.url)) {
        existing.set(art.url, { ...art, is_new_in_last_run: true });
        newArticles += 1;
      }
    }
    console.log(`  -> ${res.articles.length} post(s)`);
  }

  store.articles = Array.from(existing.values())
    .sort((a, b) => (b.published_at || b.discovered_at).localeCompare(a.published_at || a.discovered_at))
    .slice(0, 400);

  store.runs = [{ run_at: nowIso, total_fetched: totalFetched, new_articles: newArticles, errors }, ...store.runs].slice(0, 30);

  await fs.writeFile(STORE_PATH, JSON.stringify(store, null, 2) + "\n", "utf-8");
  console.log(`Scan complete: ${totalFetched} fetched, ${newArticles} new.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
