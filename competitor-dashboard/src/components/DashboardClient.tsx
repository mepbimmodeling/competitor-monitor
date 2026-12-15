"use client";

import { useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Lightbulb,
  Linkedin,
  Newspaper,
  Plus,
  RefreshCw,
  Rss,
  Search,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import type { StorageMode } from "@/lib/storage";
import type { Competitor, MonitorStore, TopicStatus, TopicSuggestion } from "@/lib/types";

interface Props {
  initialStore: MonitorStore;
  initialSuggestions: TopicSuggestion[];
  initialStorageMode: StorageMode;
}

type TabKey = "topics" | "articles" | "competitors";

const STATUS_STYLES: Record<TopicStatus, string> = {
  idea: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  planned: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  published: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  dismissed: "bg-slate-700/40 text-slate-400 border-slate-600/40",
};

function shortDate(iso?: string | null): string {
  if (!iso) return "—";
  return iso.slice(0, 10);
}

export default function DashboardClient({
  initialStore,
  initialSuggestions,
  initialStorageMode,
}: Props) {
  const [store, setStore] = useState<MonitorStore>(initialStore);
  const [suggestions, setSuggestions] = useState<TopicSuggestion[]>(initialSuggestions);
  const [storageMode, setStorageMode] = useState<StorageMode>(initialStorageMode);
  const [activeTab, setActiveTab] = useState<TabKey>("topics");

  const [scanning, setScanning] = useState(false);
  const [scanningId, setScanningId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: "ok" | "warn" | "err" } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Filters for Articles tab
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCompetitor, setSelectedCompetitor] = useState("all");
  const [selectedCluster, setSelectedCluster] = useState("all");
  const [onlyNew, setOnlyNew] = useState(false);

  // Filter for Topics tab
  const [topicStatusFilter, setTopicStatusFilter] = useState<string>("active");

  // Add Competitor form
  const [newUrl, setNewUrl] = useState("");
  const [newName, setNewName] = useState("");
  const [newLinkedin, setNewLinkedin] = useState("");
  const [addingComp, setAddingComp] = useState(false);

  const showToast = (text: string, tone: "ok" | "warn" | "err" = "ok") => {
    setToast({ text, tone });
    setTimeout(() => setToast(null), 5500);
  };

  const latestRun = store.runs[0];
  const enabledCount = store.competitors.filter((c) => c.enabled !== false).length;
  const newCount = store.articles.filter((a) => a.is_new_in_last_run).length;

  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return store.articles.filter((a) => {
      if (onlyNew && !a.is_new_in_last_run) return false;
      if (selectedCompetitor !== "all" && a.competitor_id !== selectedCompetitor) return false;
      if (selectedCluster !== "all" && a.topic_cluster !== selectedCluster) return false;
      if (q) {
        const hay = `${a.title} ${a.summary} ${a.competitor_name} ${a.topic_cluster}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [store.articles, searchQuery, selectedCompetitor, selectedCluster, onlyNew]);

  const filteredSuggestions = useMemo(() => {
    return suggestions.filter((s) => {
      if (topicStatusFilter === "active") return s.status !== "dismissed";
      if (topicStatusFilter === "all") return true;
      return s.status === topicStatusFilter;
    });
  }, [suggestions, topicStatusFilter]);

  const clusters = useMemo(
    () => Array.from(new Set(store.articles.map((a) => a.topic_cluster))).sort(),
    [store.articles],
  );

  async function handleScan(competitorId?: string) {
    setScanning(true);
    setScanningId(competitorId ?? "all");
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ competitorId, limit: 8 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Scan failed");
      setStore(data.store);
      setSuggestions(data.suggestions);
      if (data.storageMode) setStorageMode(data.storageMode);
      const errCount = data.errors?.length ?? 0;
      const msg = `Scanned ${data.totalFetched} posts (${data.newArticles} new)${
        errCount ? ` · ${errCount} warning(s)` : ""
      }.${data.persistence?.warning ? " " + data.persistence.warning : ""}`;
      showToast(msg, data.persistence?.warning ? "warn" : "ok");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Scan failed", "err");
    } finally {
      setScanning(false);
      setScanningId(null);
    }
  }

  async function handleAddCompetitor(e: React.FormEvent) {
    e.preventDefault();
    if (!newUrl.trim()) return;
    setAddingComp(true);
    try {
      const res = await fetch("/api/competitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteUrl: newUrl.trim(),
          name: newName.trim() || undefined,
          linkedinUrl: newLinkedin.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add competitor");
      setStore(data.store);
      setSuggestions(data.suggestions);
      setNewUrl("");
      setNewName("");
      setNewLinkedin("");
      showToast(`Added ${data.competitor.name}. Click "Scan" to fetch its latest blogs!`, "ok");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to add competitor", "err");
    } finally {
      setAddingComp(false);
    }
  }

  async function handleToggleCompetitor(comp: Competitor) {
    try {
      const res = await fetch("/api/competitors", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: comp.id, enabled: !(comp.enabled !== false) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      setStore(data.store);
      showToast(`${comp.name} ${comp.enabled !== false ? "paused" : "enabled"}.`, "ok");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Update failed", "err");
    }
  }

  async function handleDeleteCompetitor(comp: Competitor) {
    if (!confirm(`Remove ${comp.name} and its tracked articles?`)) return;
    try {
      const res = await fetch(`/api/competitors?id=${encodeURIComponent(comp.id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Delete failed");
      setStore(data.store);
      setSuggestions(data.suggestions);
      showToast(`Removed ${comp.name}.`, "ok");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Delete failed", "err");
    }
  }

  async function handleTopicStatus(cluster: string, status: TopicStatus) {
    try {
      const res = await fetch("/api/topics", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cluster, status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Status update failed");
      setStore(data.store);
      setSuggestions(data.suggestions);
      showToast(`Marked "${cluster}" as ${status}.`, "ok");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Status update failed", "err");
    }
  }

  function handleCopyPrompt(s: TopicSuggestion) {
    const prompt = [
      `Write an SEO blog brief and outline for ${store.target_company.name} (${store.target_company.website})`,
      `Topic Cluster: ${s.cluster}`,
      `Suggested Title: ${s.suggested_titles[0]}`,
      `Target Audience: ${s.target_audience}`,
      `UK Differentiation Angle: ${s.uk_angle}`,
      `Competitor Articles to Outperform:`,
      ...s.source_articles.slice(0, 3).map((a) => `- ${a.title} (${a.competitor_name}): ${a.url}`),
    ].join("\n");
    navigator.clipboard.writeText(prompt);
    setCopiedKey(s.cluster);
    setTimeout(() => setCopiedKey(null), 2000);
  }

  function handleExportMarkdown() {
    const lines = [
      `# Competitor Blog & Topic Intelligence — ${store.target_company.name}`,
      `Exported: ${new Date().toISOString()}`,
      "",
      "## Recommended Topics",
      ...suggestions.flatMap((s, i) => [
        `### ${i + 1}. ${s.cluster} [${s.status.toUpperCase()}]`,
        `- Competitors Active (${s.competitor_count}): ${s.competitors_active.join(", ")}`,
        `- Suggested Titles: ${s.suggested_titles.join(" | ")}`,
        `- Angle: ${s.uk_angle}`,
        ...s.source_articles.map((a) => `  - [${a.title}](${a.url}) (${a.competitor_name}, ${shortDate(a.published_at)})`),
        "",
      ]),
    ].join("\n");
    const blob = new Blob([lines], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `competitor-topics-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const storageBadge =
    storageMode === "github"
      ? { label: "GitHub Sync Active", cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" }
      : storageMode === "local"
        ? { label: "Local JSON Storage", cls: "bg-sky-500/15 text-sky-300 border-sky-500/30" }
        : { label: "Vercel Snapshot (Add GITHUB_TOKEN for UI writes)", cls: "bg-amber-500/15 text-amber-300 border-amber-500/30" };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="mb-6 flex flex-col gap-4 border-b border-slate-800 pb-6 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-white">
              {store.target_company.name} · Competitor Intelligence
            </h1>
            <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${storageBadge.cls}`}>
              {storageBadge.label}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Track competitor blogs automatically, catch newly published articles, and turn them into UK-first topic ideas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportMarkdown}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-800"
          >
            <Download className="h-4 w-4" />
            Export MD
          </button>
          <button
            type="button"
            disabled={scanning}
            onClick={() => handleScan()}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${scanning && scanningId === "all" ? "animate-spin" : ""}`} />
            {scanning && scanningId === "all" ? "Scanning Feeds..." : "Scan All Now"}
          </button>
        </div>
      </header>

      {/* Toast */}
      {toast && (
        <div
          className={`mb-5 rounded-lg border px-4 py-3 text-sm ${
            toast.tone === "ok"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
              : toast.tone === "warn"
                ? "border-amber-500/30 bg-amber-500/10 text-amber-200"
                : "border-rose-500/30 bg-rose-500/10 text-rose-200"
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* KPI Cards */}
      <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Active Competitors</p>
          <p className="mt-1 text-2xl font-bold text-white">
            {enabledCount} <span className="text-sm font-normal text-slate-400">/ {store.competitors.length}</span>
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Tracked Articles</p>
          <p className="mt-1 text-2xl font-bold text-white">{store.articles.length}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">New in Last Scan</p>
          <p className="mt-1 text-2xl font-bold text-emerald-400">{newCount}</p>
          <p className="mt-0.5 text-xs text-slate-500">Last run: {shortDate(latestRun?.run_at)}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Top Trending Cluster</p>
          <p className="mt-1 truncate text-base font-semibold text-sky-300">
            {suggestions[0]?.cluster ?? "—"}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {suggestions[0] ? `${suggestions[0].competitor_count} competitors active` : "Run scan to compute"}
          </p>
        </div>
      </section>

      {/* Tabs */}
      <nav className="mb-6 flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("topics")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
            activeTab === "topics"
              ? "bg-sky-500/20 text-sky-300 ring-1 ring-sky-500/40"
              : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
          }`}
        >
          <Lightbulb className="h-4 w-4" />
          Topic Suggestions ({suggestions.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("articles")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
            activeTab === "articles"
              ? "bg-sky-500/20 text-sky-300 ring-1 ring-sky-500/40"
              : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
          }`}
        >
          <Newspaper className="h-4 w-4" />
          Competitor Blogs ({store.articles.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("competitors")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
            activeTab === "competitors"
              ? "bg-sky-500/20 text-sky-300 ring-1 ring-sky-500/40"
              : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
          }`}
        >
          <Users className="h-4 w-4" />
          Manage Competitors &amp; LinkedIn ({store.competitors.length})
        </button>
      </nav>

      {/* TAB 1: TOPIC SUGGESTIONS */}
      {activeTab === "topics" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-400">
              Ranked by how many competitors recently published on each theme. Copy any brief prompt or mark topics Planned/Published.
            </p>
            <div className="flex items-center gap-2">
              {(["active", "idea", "planned", "published", "all"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setTopicStatusFilter(st)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition ${
                    topicStatusFilter === st
                      ? "bg-slate-700 text-white"
                      : "bg-slate-900 text-slate-400 hover:bg-slate-800"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {filteredSuggestions.map((s) => (
              <article
                key={s.cluster}
                className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/75 p-5"
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 px-2.5 py-0.5 text-xs font-semibold text-sky-300">
                        <Sparkles className="h-3.5 w-3.5" />
                        {s.competitor_count} competitor{s.competitor_count > 1 ? "s" : ""} · {s.article_count} posts
                        {s.new_count > 0 && (
                          <span className="ml-1 rounded bg-emerald-500 px-1.5 py-0.2 text-[10px] font-bold text-slate-950">
                            {s.new_count} NEW
                          </span>
                        )}
                      </span>
                      <h2 className="mt-2 text-lg font-semibold text-white">{s.cluster}</h2>
                    </div>

                    <select
                      aria-label={`Status for ${s.cluster}`}
                      value={s.status}
                      onChange={(e) => handleTopicStatus(s.cluster, e.target.value as TopicStatus)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold capitalize outline-none ${STATUS_STYLES[s.status]}`}
                    >
                      <option value="idea" className="bg-slate-900 text-slate-200">Idea</option>
                      <option value="planned" className="bg-slate-900 text-slate-200">Planned</option>
                      <option value="published" className="bg-slate-900 text-slate-200">Published</option>
                      <option value="dismissed" className="bg-slate-900 text-slate-200">Dismissed</option>
                    </select>
                  </div>

                  <p className="mt-2 text-xs text-slate-400">
                    <strong className="text-slate-300">Audience:</strong> {s.target_audience}
                  </p>

                  <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Suggested Titles
                    </p>
                    <ul className="mt-1.5 space-y-1 text-sm font-medium text-slate-100">
                      {s.suggested_titles.map((t) => (
                        <li key={t}>• {t}</li>
                      ))}
                    </ul>
                  </div>

                  <p className="mt-3 text-sm text-slate-300">
                    <strong className="text-sky-300">UK Differentiation:</strong> {s.uk_angle}
                  </p>
                  <p className="mt-2 border-l-2 border-sky-500/60 pl-3 text-xs text-slate-400">
                    {s.reactive_idea}
                  </p>
                </div>

                <div className="mt-4 border-t border-slate-800 pt-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-400">
                      Active: {s.competitors_active.join(", ")}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyPrompt(s)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700"
                    >
                      {copiedKey === s.cluster ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" /> Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" /> Copy Brief Prompt
                        </>
                      )}
                    </button>
                  </div>

                  <details className="text-xs text-slate-400">
                    <summary className="cursor-pointer font-medium text-slate-300 hover:text-sky-300">
                      View {s.source_articles.length} competitor trigger article(s)
                    </summary>
                    <ul className="mt-2 space-y-1.5">
                      {s.source_articles.map((art) => (
                        <li key={art.url} className="flex items-start justify-between gap-2">
                          <a
                            href={art.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-sky-400 hover:underline"
                          >
                            <span>{art.title}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                          <span className="shrink-0 text-slate-500">
                            {art.competitor_name} · {shortDate(art.published_at)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </details>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: COMPETITOR BLOGS FEED */}
      {activeTab === "articles" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search blog titles, topics, keywords..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 outline-none focus:border-sky-500"
              />
            </div>

            <select
              value={selectedCompetitor}
              onChange={(e) => setSelectedCompetitor(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none focus:border-sky-500"
            >
              <option value="all">All Competitors</option>
              {store.competitors.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>

            <select
              value={selectedCluster}
              onChange={(e) => setSelectedCluster(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none focus:border-sky-500"
            >
              <option value="all">All Topic Clusters</option>
              {clusters.map((cl) => (
                <option key={cl} value={cl}>{cl}</option>
              ))}
            </select>

            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-300">
              <input
                type="checkbox"
                checked={onlyNew}
                onChange={(e) => setOnlyNew(e.target.checked)}
                className="h-4 w-4 rounded border-slate-600 bg-slate-950 text-sky-500"
              />
              New Only
            </label>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/70">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-800 bg-slate-950/80 text-xs uppercase text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Competitor</th>
                    <th className="px-4 py-3">Article &amp; Summary</th>
                    <th className="px-4 py-3">Topic Cluster</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {filteredArticles.map((art) => (
                    <tr key={art.url} className="hover:bg-slate-800/35">
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-400">
                        {shortDate(art.published_at)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-200">
                        {art.competitor_name}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-start gap-2">
                          {art.is_new_in_last_run && (
                            <span className="mt-0.5 shrink-0 rounded bg-emerald-500 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                              NEW
                            </span>
                          )}
                          <div>
                            <a
                              href={art.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 font-medium text-sky-400 hover:underline"
                            >
                              {art.title}
                              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                            </a>
                            {art.summary && (
                              <p className="mt-1 line-clamp-2 text-xs text-slate-400">{art.summary}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="rounded-full bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-300">
                          {art.topic_cluster}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {filteredArticles.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-10 text-center text-slate-400">
                        No articles match your current filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: COMPETITOR MANAGER & LINKEDIN */}
      {activeTab === "competitors" && (
        <div className="space-y-6">
          {/* Add Competitor Form */}
          <form
            onSubmit={handleAddCompetitor}
            className="rounded-xl border border-slate-800 bg-slate-900/75 p-5"
          >
            <h2 className="text-base font-semibold text-white">Add New Competitor</h2>
            <p className="mt-1 text-xs text-slate-400">
              Enter their website URL — the tool automatically probes their RSS feed, XML sitemap, blog URL, and LinkedIn company page.
            </p>
            <div className="mt-4 grid gap-3 md:grid-cols-4">
              <input
                type="text"
                required
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                placeholder="https://competitor.com"
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-sky-500 md:col-span-2"
              />
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Display Name (optional)"
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-sky-500"
              />
              <button
                type="submit"
                disabled={addingComp}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                {addingComp ? "Probing..." : "Auto-Detect & Add"}
              </button>
            </div>
            <input
              type="text"
              value={newLinkedin}
              onChange={(e) => setNewLinkedin(e.target.value)}
              placeholder="Optional LinkedIn Company URL (if not auto-detected)"
              className="mt-3 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-sky-500"
            />
          </form>

          {/* Competitor Cards */}
          <div className="grid gap-4 md:grid-cols-2">
            {store.competitors.map((comp) => {
              const articleCount = store.articles.filter((a) => a.competitor_id === comp.id).length;
              const isEnabled = comp.enabled !== false;
              return (
                <div
                  key={comp.id}
                  className={`rounded-xl border p-4 transition ${
                    isEnabled
                      ? "border-slate-800 bg-slate-900/75"
                      : "border-slate-800/60 bg-slate-950/60 opacity-70"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-white">{comp.name}</h3>
                      <p className="text-xs text-slate-400">
                        {articleCount} tracked article(s) · Last scan: {shortDate(comp.last_scanned_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={scanning}
                        onClick={() => handleScan(comp.id)}
                        title="Scan this competitor now"
                        className="rounded-lg border border-slate-700 bg-slate-800 p-2 text-slate-300 hover:bg-slate-700"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${
                            scanning && scanningId === comp.id ? "animate-spin text-sky-400" : ""
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleCompetitor(comp)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                          isEnabled
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                            : "border-slate-700 bg-slate-800 text-slate-400"
                        }`}
                      >
                        {isEnabled ? "Active" : "Paused"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCompetitor(comp)}
                        title="Remove competitor"
                        className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2 text-rose-300 hover:bg-rose-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2 text-xs">
                    <a
                      href={comp.site_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-slate-300 hover:border-sky-500/50 hover:text-sky-300"
                    >
                      <Globe className="h-3.5 w-3.5" /> Website
                    </a>
                    {comp.feed_url ? (
                      <a
                        href={comp.feed_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-emerald-300 hover:border-emerald-500/50"
                      >
                        <Rss className="h-3.5 w-3.5" /> RSS Feed
                      </a>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-slate-950 px-2.5 py-1 text-slate-400">
                        Sitemap + Blog Mode
                      </span>
                    )}
                    {comp.linkedin_url && (
                      <a
                        href={comp.linkedin_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-sky-300 hover:bg-sky-500/20"
                      >
                        <Linkedin className="h-3.5 w-3.5" /> LinkedIn Page
                      </a>
                    )}
                  </div>

                  {comp.last_error && (
                    <p className="mt-2 rounded bg-rose-500/10 px-2.5 py-1 text-xs text-rose-300">
                      Warning: {comp.last_error}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 text-xs text-slate-400">
            <strong className="text-slate-200">LinkedIn Articles Note:</strong> LinkedIn blocks unauthenticated scraping and provides no public RSS feeds. Company LinkedIn links above give one-click access to check their LinkedIn articles/newsletters, while website blogs &amp; sitemaps are tracked automatically every day via GitHub Actions.
          </div>
        </div>
      )}
    </div>
  );
}
