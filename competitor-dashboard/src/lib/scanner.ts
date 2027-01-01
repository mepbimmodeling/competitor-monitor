import * as cheerio from "cheerio";
import { XMLParser } from "fast-xml-parser";
import { classifyTopic } from "./topics";
import type { Article, Competitor } from "./types";

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
};

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  trimValues: true,
});

async function fetchText(url: string, timeoutMs = 12000): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: HEADERS,
      signal: controller.signal,
      redirect: "follow",
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

function stripHtml(raw: string, maxLen = 360): string {
  if (!raw) return "";
  const $ = cheerio.load(raw);
  $("script, style").remove();
  const clean = $.text().replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, maxLen - 1).replace(/\s+\S*$/, "") + "…";
}

function normalizeDate(raw?: string | null): string {
  if (!raw) return "";
  const trimmed = String(raw).trim();
  const parsed = Date.parse(trimmed);
  if (!Number.isNaN(parsed)) {
    return new Date(parsed).toISOString().replace(/\.\d{3}Z$/, "Z");
  }
  const m = trimmed.match(/(\d{4}-\d{2}-\d{2})/);
  return m ? `${m[1]}T00:00:00Z` : "";
}

function asArray<T>(val: T | T[] | undefined | null): T[] {
  if (val === undefined || val === null) return [];
  return Array.isArray(val) ? val : [val];
}

function textVal(node: unknown): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (node && typeof node === "object" && "#text" in node) {
    return String((node as Record<string, unknown>)["#text"] ?? "");
  }
  return "";
}

function cleanArticleUrl(raw: string): string {
  const trimmed = raw.trim();
  try {
    const u = new URL(trimmed);
    u.hash = "";
    for (const key of Array.from(u.searchParams.keys())) {
      if (key.toLowerCase().startsWith("utm_")) {
        u.searchParams.delete(key);
      }
    }
    return u.toString();
  } catch {
    return trimmed.split("#")[0];
  }
}

function parseFeedXml(xmlText: string, comp: Competitor, limit: number, nowIso: string): Article[] {
  const cleanXml = xmlText.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "");
  const doc = xmlParser.parse(cleanXml);
  const articles: Article[] = [];

  const rssItems = asArray(doc?.rss?.channel?.item);
  if (rssItems.length > 0) {
    for (const item of rssItems.slice(0, limit)) {
      const title = stripHtml(textVal(item.title), 200);
      const link = cleanArticleUrl(textVal(item.link));
      const pubAt = normalizeDate(textVal(item.pubDate) || textVal(item["dc:date"]));
      const cats = asArray(item.category).map((c) => stripHtml(textVal(c), 60)).filter(Boolean);
      const rawDesc = textVal(item.description) || textVal(item["content:encoded"]);
      const summary = stripHtml(rawDesc);
      if (title && link) {
        articles.push({
          url: link,
          competitor_id: comp.id,
          competitor_name: comp.name,
          title,
          published_at: pubAt,
          discovered_at: nowIso,
          source_type: "rss",
          categories: cats,
          summary,
          topic_cluster: classifyTopic(title, summary, cats),
        });
      }
    }
    return articles;
  }

  const atomEntries = asArray(doc?.feed?.entry);
  for (const entry of atomEntries.slice(0, limit)) {
    const title = stripHtml(textVal(entry.title), 200);
    let link = "";
    for (const l of asArray(entry.link)) {
      if (typeof l === "string") {
        link = l;
        break;
      }
      if (l && typeof l === "object") {
        const obj = l as Record<string, unknown>;
        if (!obj["@_rel"] || obj["@_rel"] === "alternate") {
          link = String(obj["@_href"] ?? "");
          break;
        }
      }
    }
    const pubAt = normalizeDate(textVal(entry.published) || textVal(entry.updated));
    const cats = asArray(entry.category)
      .map((c) => (typeof c === "object" && c ? String((c as Record<string, unknown>)["@_term"] ?? "") : textVal(c)))
      .filter(Boolean);
    const summary = stripHtml(textVal(entry.summary) || textVal(entry.content));
    if (title && link) {
      articles.push({
        url: cleanArticleUrl(link),
        competitor_id: comp.id,
        competitor_name: comp.name,
        title,
        published_at: pubAt,
        discovered_at: nowIso,
        source_type: "atom",
        categories: cats,
        summary,
        topic_cluster: classifyTopic(title, summary, cats),
      });
    }
  }
  return articles;
}

async function fetchViaBlogAndSitemap(comp: Competitor, limit: number, nowIso: string): Promise<Article[]> {
  const siteUrl = comp.site_url.replace(/\/$/, "");
  const blogUrl = comp.blog_url || `${siteUrl}/blog/`;
  const marker = (comp.article_url_contains || "/blog/").replace(/\/$/, "").toLowerCase();
  const host = new URL(siteUrl).host;

  const candidates = new Map<string, string>();
  const orderedLinks: string[] = [];

  try {
    const blogHtml = await fetchText(blogUrl, 12000);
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
        if (
          abs.host === host &&
          norm.includes(marker) &&
          !norm.endsWith(marker) &&
          !/\.(jpg|jpeg|png|webp|svg|css|js|pdf)$|\/page\/\d+$/i.test(norm)
        ) {
          if (!orderedLinks.includes(clean)) {
            orderedLinks.push(clean);
            candidates.set(clean, "");
          }
        }
      } catch {
        // ignore malformed href
      }
    });
  } catch {
    // ignore blog index failures if sitemap works
  }

  if (comp.sitemap_url) {
    try {
      const smXml = await fetchText(comp.sitemap_url, 12000);
      const doc = xmlParser.parse(smXml);
      const urls = asArray(doc?.urlset?.url);
      for (const u of urls) {
        const loc = textVal(u.loc).trim();
        const lastmod = normalizeDate(textVal(u.lastmod));
        const norm = loc.replace(/\/$/, "").toLowerCase();
        if (loc && norm.includes(marker) && !norm.endsWith(marker)) {
          if (!candidates.has(loc) || (lastmod && !candidates.get(loc))) {
            candidates.set(loc, lastmod);
          }
        }
      }
    } catch {
      // ignore sitemap errors
    }
  }

  const prioritized = [...orderedLinks.slice(0, limit)];
  const extra = Array.from(candidates.entries())
    .filter(([u]) => !prioritized.includes(u))
    .sort((a, b) => b[1].localeCompare(a[1]));
  for (const [u] of extra) {
    if (prioritized.length >= limit) break;
    prioritized.push(u);
  }

  const settled = await Promise.allSettled(
    prioritized.slice(0, limit).map(async (artUrl): Promise<Article | null> => {
      const pageHtml = await fetchText(artUrl, 10000);
      const $ = cheerio.load(pageHtml);
      const title = stripHtml(
        $('meta[property="og:title"]').attr("content") ||
          $("h1").first().text() ||
          $("title").text() ||
          "",
        200,
      );
      const summary = stripHtml(
        $('meta[name="description"]').attr("content") ||
          $('meta[property="og:description"]').attr("content") ||
          "",
      );
      let pubRaw =
        $('meta[property="article:published_time"]').attr("content") ||
        $("time[datetime]").first().attr("datetime") ||
        "";
      if (!pubRaw) {
        const m = pageHtml.match(/"datePublished"\s*:\s*"([^"]+)"/i);
        if (m) pubRaw = m[1];
      }
      const pubAt = normalizeDate(pubRaw) || candidates.get(artUrl) || "";
      if (!title) return null;
      return {
        url: artUrl,
        competitor_id: comp.id,
        competitor_name: comp.name,
        title,
        published_at: pubAt,
        discovered_at: nowIso,
        source_type: "sitemap+blog",
        categories: [],
        summary,
        topic_cluster: classifyTopic(title, summary, []),
      };
    }),
  );

  return settled
    .filter((r): r is PromiseFulfilledResult<Article | null> => r.status === "fulfilled" && r.value !== null)
    .map((r) => r.value as Article);
}

function defaultLinkedInQuery(comp: Pick<Competitor, "name" | "site_url">): string {
  const host = (() => {
    try {
      return new URL(comp.site_url).host.replace(/^www\./, "");
    } catch {
      return "";
    }
  })();
  const cleanName = comp.name.replace(/\([^)]*\)/g, "").trim();
  const terms = [cleanName, host].filter((t) => t.length >= 3).map((t) => `"${t}"`);
  return terms.length > 0 ? `site:linkedin.com/pulse (${terms.join(" OR ")})` : "";
}

async function fetchLinkedInPulseArticles(
  comp: Competitor,
  limit: number,
  nowIso: string,
): Promise<Article[]> {
  const query = (comp.linkedin_query ?? defaultLinkedInQuery(comp)).trim();
  if (!query) return [];

  const rssUrl =
    "https://news.google.com/rss/search?q=" +
    encodeURIComponent(query) +
    "&hl=en-US&gl=US&ceid=US:en";

  try {
    const xmlText = await fetchText(rssUrl, 10000);
    const cleanXml = xmlText.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "");
    const doc = xmlParser.parse(cleanXml);
    const items = asArray(doc?.rss?.channel?.item);
    const parsed: Article[] = [];

    for (const item of items) {
      const rawTitle = stripHtml(textVal(item.title), 220);
      const title = rawTitle.replace(/\s*[-|]\s*LinkedIn$/i, "").trim();
      const link = cleanArticleUrl(textVal(item.link));
      const pubAt = normalizeDate(textVal(item.pubDate));
      const summary = stripHtml(textVal(item.description));
      if (!title || !link) continue;
      if (pubAt && pubAt < "2025-01-01T00:00:00Z") continue;

      parsed.push({
        url: link,
        competitor_id: comp.id,
        competitor_name: comp.name,
        title,
        published_at: pubAt,
        discovered_at: nowIso,
        source_type: "linkedin",
        categories: ["LinkedIn Article"],
        summary,
        topic_cluster: classifyTopic(title, summary, ["LinkedIn"]),
      });
    }

    parsed.sort((a, b) => (b.published_at || "").localeCompare(a.published_at || ""));
    return parsed.slice(0, Math.min(limit, 5));
  } catch {
    return [];
  }
}

export async function scanSingleCompetitor(
  comp: Competitor,
  limit = 8,
  nowIso = new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
): Promise<{ articles: Article[]; error: string | null }> {
  const scanWebsite = async (): Promise<{ articles: Article[]; error: string | null }> => {
    if (comp.feed_url) {
      try {
        const xml = await fetchText(comp.feed_url, 12000);
        const parsed = parseFeedXml(xml, comp, limit, nowIso);
        if (parsed.length > 0) {
          return { articles: parsed, error: null };
        }
      } catch (err) {
        try {
          const fallback = await fetchViaBlogAndSitemap(comp, limit, nowIso);
          if (fallback.length > 0) {
            return { articles: fallback, error: null };
          }
        } catch {
          // ignore secondary error
        }
        return {
          articles: [],
          error: err instanceof Error ? err.message : String(err),
        };
      }
    }

    try {
      const articles = await fetchViaBlogAndSitemap(comp, limit, nowIso);
      return { articles, error: null };
    } catch (err) {
      return {
        articles: [],
        error: err instanceof Error ? err.message : String(err),
      };
    }
  };

  const [siteRes, liArticles] = await Promise.all([
    scanWebsite(),
    fetchLinkedInPulseArticles(comp, limit, nowIso),
  ]);

  return {
    articles: [...siteRes.articles, ...liArticles],
    error: siteRes.error,
  };
}

export async function probeCompetitorEndpoints(rawUrl: string, customName?: string): Promise<Competitor> {
  const normalized = /^https?:\/\//i.test(rawUrl.trim())
    ? rawUrl.trim()
    : `https://${rawUrl.trim()}`;
  const parsed = new URL(normalized);
  const siteUrl = `${parsed.protocol}//${parsed.host}/`;
  const id = parsed.host.replace(/^www\./, "").replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "").toLowerCase();
  const name = customName?.trim() || parsed.host.replace(/^www\./, "");

  let feedUrl: string | null = null;
  for (const path of ["feed/", "blogs/feed/", "blog/feed/", "rss.xml"]) {
    try {
      const text = await fetchText(siteUrl + path, 7000);
      if (/<rss|<feed/i.test(text.slice(0, 600))) {
        feedUrl = siteUrl + path;
        break;
      }
    } catch {
      // continue probing
    }
  }

  let sitemapUrl: string | null = null;
  for (const path of ["sitemap_index.xml", "sitemap.xml"]) {
    try {
      const text = await fetchText(siteUrl + path, 7000);
      if (/<sitemapindex|<urlset/i.test(text.slice(0, 600))) {
        sitemapUrl = siteUrl + path;
        break;
      }
    } catch {
      // continue probing
    }
  }

  let blogUrl: string | null = null;
  for (const path of ["blog/", "blogs/", "insights/"]) {
    try {
      await fetchText(siteUrl + path, 7000);
      blogUrl = siteUrl + path;
      break;
    } catch {
      // continue probing
    }
  }

  let linkedinUrl: string | null = null;
  try {
    const homeHtml = await fetchText(siteUrl, 8000);
    const m = homeHtml.match(/https?:\/\/(?:[a-z]+\.)?linkedin\.com\/(?:company|in|showcase)\/[A-Za-z0-9\-_%]+\/?/i);
    if (m) linkedinUrl = m[0].replace(/\/$/, "") + "/";
  } catch {
    // ignore homepage failure
  }

  return {
    id,
    name,
    site_url: siteUrl,
    feed_url: feedUrl,
    sitemap_url: sitemapUrl,
    blog_url: blogUrl ?? `${siteUrl}blog/`,
    linkedin_url: linkedinUrl,
    linkedin_query: defaultLinkedInQuery({ name, site_url: siteUrl }),
    enabled: true,
    last_scanned_at: null,
    last_error: null,
  };
}
