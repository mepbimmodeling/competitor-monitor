import { scanSingleCompetitor } from "./scanner";
import { writeStore } from "./storage";
import { buildTopicSuggestions } from "./topics";
import type { Article, MonitorStore } from "./types";

export async function executeScan(
  store: MonitorStore,
  options: { competitorId?: string; limit?: number; persist?: boolean } = {},
) {
  const limit = options.limit ?? 8;
  const nowIso = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  const targets = store.competitors.filter((c) =>
    options.competitorId ? c.id === options.competitorId : c.enabled !== false,
  );

  const settled = await Promise.all(
    targets.map(async (comp) => {
      const result = await scanSingleCompetitor(comp, limit, nowIso);
      return { comp, ...result };
    }),
  );

  const existingByUrl = new Map<string, Article>(store.articles.map((a) => [a.url, a]));
  // Reset previous run's "new" markers when doing a full scan
  if (!options.competitorId) {
    for (const a of existingByUrl.values()) {
      a.is_new_in_last_run = false;
    }
  }

  let totalFetched = 0;
  let newArticles = 0;
  const errors: Array<{ competitor: string; error: string }> = [];

  for (const item of settled) {
    item.comp.last_scanned_at = nowIso;
    item.comp.last_error = item.error;
    if (item.error) {
      errors.push({ competitor: item.comp.name, error: item.error });
    }
    totalFetched += item.articles.length;

    for (const art of item.articles) {
      const prev = existingByUrl.get(art.url);
      if (!prev) {
        art.is_new_in_last_run = true;
        existingByUrl.set(art.url, art);
        newArticles += 1;
      } else {
        existingByUrl.set(art.url, {
          ...prev,
          title: art.title || prev.title,
          published_at: art.published_at || prev.published_at,
          summary: art.summary || prev.summary,
          topic_cluster: art.topic_cluster || prev.topic_cluster,
          categories: art.categories.length > 0 ? art.categories : prev.categories,
        });
      }
    }
  }

  // Keep newest 400 articles sorted by published/discovered date
  store.articles = Array.from(existingByUrl.values())
    .sort((a, b) => (b.published_at || b.discovered_at).localeCompare(a.published_at || a.discovered_at))
    .slice(0, 400);

  store.runs = [
    { run_at: nowIso, total_fetched: totalFetched, new_articles: newArticles, errors },
    ...store.runs,
  ].slice(0, 30);

  const persistence =
    options.persist === false
      ? { persisted: false, mode: "local" as const }
      : await writeStore(store, `chore(monitor): scan (${newArticles} new articles)`);

  const suggestions = buildTopicSuggestions(store.articles, store.target_company, store.topic_workflow);
  return {
    store,
    suggestions,
    totalFetched,
    newArticles,
    errors,
    persistence,
  };
}
