"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Edit3,
  EyeOff,
  FileText,
  Globe,
  Lightbulb,
  Linkedin,
  Moon,
  Newspaper,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Rss,
  Save,
  Search,
  Sparkles,
  Sun,
  Trash2,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import type { StorageMode } from "@/lib/storage";
import { buildIndustryTrends } from "@/lib/trends";
import type { Competitor, MonitorStore, TopicStatus, TopicSuggestion, UniquenessCheck } from "@/lib/types";

function UniquenessBadge({ check }: { check?: UniquenessCheck }) {
  if (!check) return null;
  if (check.status === "overlap_warning") {
    return (
      <span
        title={
          check.closest_article
            ? `Near-match (${check.max_overlap_pct}%): ${check.closest_article.title} (${check.closest_article.competitor_name})`
            : undefined
        }
        className="inline-flex items-center gap-1 rounded bg-[var(--highlight-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--highlight-ink)]"
      >
        Overlap {check.max_overlap_pct}%
      </span>
    );
  }
  if (check.status === "distinct_angle") {
    return (
      <span
        title={
          check.closest_article
            ? `Distinct angle (${check.max_overlap_pct}% keyword overlap with "${check.closest_article.title}")`
            : undefined
        }
        className="inline-flex items-center gap-1 rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent)]"
      >
        Distinct · {check.max_overlap_pct}% overlap
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded bg-[var(--success-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--success)]">
      Verified Unique
    </span>
  );
}

interface Props {
  initialStore: MonitorStore;
  initialSuggestions: TopicSuggestion[];
  initialStorageMode: StorageMode;
}

type NavTab = "topics" | "trends" | "articles" | "competitors" | "activity";

const STATUS_BADGE: Record<TopicStatus, string> = {
  idea: "bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--border)]",
  planned: "bg-[var(--highlight-soft)] text-[var(--highlight-ink)] border-[var(--border)]",
  published: "bg-[var(--success-soft)] text-[var(--success)] border-[var(--border)]",
  dismissed: "bg-[var(--surface-2)] text-[var(--ink-3)] border-[var(--border)]",
};

function shortDate(iso?: string | null): string {
  if (!iso) return "—";
  return iso.slice(0, 10);
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return "Never";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function DashboardClient({
  initialStore,
  initialSuggestions,
  initialStorageMode,
}: Props) {
  const [store, setStore] = useState<MonitorStore>(initialStore);
  const [suggestions, setSuggestions] = useState<TopicSuggestion[]>(initialSuggestions);
  const [storageMode, setStorageMode] = useState<StorageMode>(initialStorageMode);
  const [activeTab, setActiveTab] = useState<NavTab>("topics");
  const [themeMode, setThemeMode] = useState<"light" | "dark">("light");

  useEffect(() => {
    const saved = localStorage.getItem("theme");
    const attr = document.body.getAttribute("data-theme");
    const initial = saved === "dark" || attr === "dark" ? "dark" : "light";
    document.body.setAttribute("data-theme", initial);
    setThemeMode(initial);
  }, []);

  const setTheme = (mode: "light" | "dark") => {
    document.body.setAttribute("data-theme", mode);
    localStorage.setItem("theme", mode);
    setThemeMode(mode);
  };

  const [scanning, setScanning] = useState(false);
  const [scanningId, setScanningId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: "ok" | "warn" | "err" } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Topics tab state + Brief Drawer
  const [topicStatusFilter, setTopicStatusFilter] = useState<string>("active");
  const [topicSearch, setTopicSearch] = useState("");
  const [drawerCluster, setDrawerCluster] = useState<string | null>(null);
  const [drawerNotes, setDrawerNotes] = useState("");
  const [savingTopic, setSavingTopic] = useState(false);

  // Industry Trends tab state
  const [trendMomentumFilter, setTrendMomentumFilter] = useState<string>("all");
  const [trendSearch, setTrendSearch] = useState("");

  // Articles tab filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCompetitor, setSelectedCompetitor] = useState("all");
  const [selectedCluster, setSelectedCluster] = useState("all");
  const [selectedSource, setSelectedSource] = useState<"all" | "website" | "linkedin">("all");
  const [dateWindow, setDateWindow] = useState<"all" | "7" | "30" | "90">("all");
  const [onlyNew, setOnlyNew] = useState(false);

  // Competitor add & inline edit
  const [newUrl, setNewUrl] = useState("");
  const [newName, setNewName] = useState("");
  const [newLinkedin, setNewLinkedin] = useState("");
  const [addingComp, setAddingComp] = useState(false);
  const [editingCompId, setEditingCompId] = useState<string | null>(null);
  const [editCompName, setEditCompName] = useState("");
  const [editCompLinkedin, setEditCompLinkedin] = useState("");
  const [editCompFeed, setEditCompFeed] = useState("");

  const showToast = (text: string, tone: "ok" | "warn" | "err" = "ok") => {
    setToast({ text, tone });
    setTimeout(() => setToast(null), 5500);
  };

  const latestRun = store.runs[0];
  const enabledCount = store.competitors.filter((c) => c.enabled !== false).length;
  const newCount = store.articles.filter((a) => a.is_new_in_last_run).length;
  const plannedOrPublished = suggestions.filter(
    (s) => s.status === "planned" || s.status === "published",
  ).length;

  const activeDrawerTopic = useMemo(
    () => suggestions.find((s) => s.cluster === drawerCluster) ?? null,
    [suggestions, drawerCluster],
  );

  function openBriefDrawer(s: TopicSuggestion) {
    setDrawerCluster(s.cluster);
    setDrawerNotes(s.notes ?? "");
  }

  const filteredSuggestions = useMemo(() => {
    const q = topicSearch.trim().toLowerCase();
    return suggestions.filter((s) => {
      if (topicStatusFilter === "active" && s.status === "dismissed") return false;
      if (topicStatusFilter !== "active" && topicStatusFilter !== "all" && s.status !== topicStatusFilter) {
        return false;
      }
      if (q) {
        const hay = `${s.cluster} ${s.suggested_titles.join(" ")} ${s.target_audience} ${s.competitors_active.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [suggestions, topicStatusFilter, topicSearch]);

  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const cutoff =
      dateWindow === "all" ? 0 : Date.now() - Number(dateWindow) * 24 * 60 * 60 * 1000;
    return store.articles.filter((a) => {
      if (onlyNew && !a.is_new_in_last_run) return false;
      if (selectedCompetitor !== "all" && a.competitor_id !== selectedCompetitor) return false;
      if (selectedCluster !== "all" && a.topic_cluster !== selectedCluster) return false;
      if (selectedSource === "linkedin" && a.source_type !== "linkedin") return false;
      if (selectedSource === "website" && a.source_type === "linkedin") return false;
      if (cutoff > 0 && a.published_at) {
        const ts = Date.parse(a.published_at);
        if (!Number.isNaN(ts) && ts < cutoff) return false;
      }
      if (q) {
        const hay = `${a.title} ${a.summary} ${a.competitor_name} ${a.topic_cluster}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [store.articles, searchQuery, selectedCompetitor, selectedCluster, selectedSource, dateWindow, onlyNew]);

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
      showToast(
        `Scanned ${data.totalFetched} posts (${data.newArticles} new)${errCount ? ` · ${errCount} warning(s)` : ""}.${
          data.persistence?.warning ? " " + data.persistence.warning : ""
        }`,
        data.persistence?.warning ? "warn" : "ok",
      );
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
      showToast(`Added ${data.competitor.name}. Run "Scan" to pull its latest blogs.`, "ok");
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
      showToast(`${comp.name} ${comp.enabled !== false ? "paused" : "activated"}.`, "ok");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Update failed", "err");
    }
  }

  function startEditCompetitor(comp: Competitor) {
    setEditingCompId(comp.id);
    setEditCompName(comp.name);
    setEditCompLinkedin(comp.linkedin_url ?? "");
    setEditCompFeed(comp.feed_url ?? "");
  }

  async function saveEditCompetitor(compId: string) {
    try {
      const res = await fetch("/api/competitors", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: compId,
          name: editCompName.trim(),
          linkedin_url: editCompLinkedin.trim() || null,
          feed_url: editCompFeed.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      setStore(data.store);
      setEditingCompId(null);
      showToast("Competitor settings saved.", "ok");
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

  async function handleSaveTopic(cluster: string, status: TopicStatus, notes?: string) {
    setSavingTopic(true);
    try {
      const res = await fetch("/api/topics", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cluster, status, notes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Status update failed");
      setStore(data.store);
      setSuggestions(data.suggestions);
      showToast(`Saved "${cluster}" (${status}).`, "ok");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Status update failed", "err");
    } finally {
      setSavingTopic(false);
    }
  }

  function copyText(key: string, text: string) {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  function copyBriefPrompt(s: TopicSuggestion) {
    const sitePart = store.target_company.website ? ` (${store.target_company.website})` : "";
    const prompt = [
      `Write a detailed SEO blog brief & outline for ${store.target_company.name}${sitePart}`,
      `Topic Cluster: ${s.cluster}`,
      `Primary Title Idea: ${s.suggested_titles[0]}`,
      `Target Audience: ${s.target_audience}`,
      `Differentiation Angle: ${s.differentiation_angle}`,
      `Suggested H2 Outline:`,
      ...s.starter_outline.map((h, i) => `${i + 1}. ${h}`),
      `Competitor Articles to Outperform:`,
      ...s.source_articles.slice(0, 4).map((a) => `- ${a.title} (${a.competitor_name}): ${a.url}`),
    ].join("\n");
    copyText(`prompt:${s.cluster}`, prompt);
  }

  function handleExportMarkdown() {
    const lines = [
      `# Competitor Intelligence Report — ${store.target_company.name}`,
      `Exported: ${new Date().toISOString()}`,
      "",
      "## Recommended Topics",
      ...suggestions.flatMap((s, i) => [
        `### ${i + 1}. ${s.cluster} [${s.status.toUpperCase()}]`,
        `- Competitors Active (${s.competitor_count}): ${s.competitors_active.join(", ")}`,
        `- Suggested Titles: ${s.suggested_titles.join(" | ")}`,
        `- Angle: ${s.differentiation_angle}`,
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

  function handleExportCsv() {
    const esc = (v: string) => `"${(v || "").replace(/"/g, '""')}"`;
    const rows = [
      ["Date", "Competitor", "Title", "Topic Cluster", "URL", "New"],
      ...filteredArticles.map((a) => [
        shortDate(a.published_at),
        a.competitor_name,
        a.title,
        a.topic_cluster,
        a.url,
        a.is_new_in_last_run ? "YES" : "NO",
      ]),
    ]
      .map((r) => r.map(esc).join(","))
      .join("\n");
    const blob = new Blob([rows], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `competitor-articles-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const industryTrends = useMemo(
    () => buildIndustryTrends(store.articles),
    [store.articles],
  );

  const filteredTrends = useMemo(() => {
    const q = trendSearch.trim().toLowerCase();
    return industryTrends.filter((t) => {
      if (trendMomentumFilter !== "all" && t.momentum !== trendMomentumFilter) return false;
      if (q) {
        const hay = `${t.title} ${t.category} ${t.why_trending} ${t.article_ideas.map((i) => i.title).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [industryTrends, trendMomentumFilter, trendSearch]);

  const navItems: Array<{ id: NavTab; label: string; badge?: string | number; icon: React.ReactNode }> = [
    {
      id: "topics",
      label: "Topic Ideas",
      badge: suggestions.length,
      icon: <Lightbulb className="h-4 w-4" />,
    },
    {
      id: "trends",
      label: "Industry Trends",
      badge: industryTrends.length,
      icon: <TrendingUp className="h-4 w-4" />,
    },
    {
      id: "articles",
      label: "Blog Radar",
      badge: newCount > 0 ? `${newCount} new` : store.articles.length,
      icon: <Newspaper className="h-4 w-4" />,
    },
    {
      id: "competitors",
      label: "Competitors",
      badge: `${enabledCount}/${store.competitors.length}`,
      icon: <Users className="h-4 w-4" />,
    },
    {
      id: "activity",
      label: "Scan History",
      badge: store.runs.length,
      icon: <Activity className="h-4 w-4" />,
    },
  ];

  const syncLabel =
    storageMode === "github"
      ? "GitHub Sync Active"
      : storageMode === "local"
        ? "Local File Sync"
        : "Vercel Read-Only Snapshot";

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--ink)] lg:flex-row">
      {/* Left Sidebar */}
      <aside className="flex w-full shrink-0 flex-col justify-between border-b border-[var(--sidebar-border)] bg-[var(--sidebar-bg)] text-[var(--sidebar-ink)] lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:border-b-0 lg:border-r">
        <div className="p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent)]">
                {store.target_company.name}
              </p>
              <h1 className="text-lg font-bold tracking-tight text-[var(--sidebar-ink)]">Competitor Radar</h1>
            </div>
            <span
              title="Search engines blocked via noindex + X-Robots-Tag + robots.txt"
              className="inline-flex items-center gap-1 rounded-full border border-[var(--sidebar-border)] bg-[var(--sidebar-surface)] px-2 py-0.5 text-[10px] font-medium text-[var(--sidebar-muted)]"
            >
              <EyeOff className="h-3 w-3 text-[var(--success)]" />
              noindex
            </span>
          </div>

          <nav className="mt-6 grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-1">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-left text-sm font-medium transition ${
                    active
                      ? "border-[var(--sidebar-active-border)] bg-[var(--sidebar-active-bg)] text-[var(--sidebar-ink)]"
                      : "border-transparent text-[var(--sidebar-muted)] hover:bg-[var(--sidebar-surface)] hover:text-[var(--sidebar-ink)]"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span className={active ? "text-[var(--accent)]" : "text-[var(--sidebar-muted)]"}>{item.icon}</span>
                    {item.label}
                  </span>
                  {item.badge !== undefined && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        active
                          ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                          : "bg-[var(--sidebar-surface)] text-[var(--sidebar-muted)]"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-[var(--sidebar-border)] p-5">
          <div className="mb-3 flex items-center justify-between rounded-lg border border-[var(--sidebar-border)] bg-[var(--sidebar-surface)] p-2 text-xs">
            <span className="px-1 font-medium text-[var(--sidebar-muted)]">Theme</span>
            <div className="inline-flex rounded-md bg-[var(--sidebar-bg)] p-0.5">
              <button
                type="button"
                onClick={() => setTheme("light")}
                className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold transition ${
                  themeMode === "light"
                    ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "text-[var(--sidebar-muted)] hover:text-[var(--sidebar-ink)]"
                }`}
              >
                <Sun className="h-3 w-3" />
                Light
              </button>
              <button
                type="button"
                onClick={() => setTheme("dark")}
                className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold transition ${
                  themeMode === "dark"
                    ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "text-[var(--sidebar-muted)] hover:text-[var(--sidebar-ink)]"
                }`}
              >
                <Moon className="h-3 w-3" />
                Dark
              </button>
            </div>
          </div>

          <div className="mb-3 rounded-lg border border-[var(--sidebar-border)] bg-[var(--sidebar-surface)] p-3 text-xs">
            <p className="font-semibold text-[var(--sidebar-ink)]">{syncLabel}</p>
            <p className="mt-1 text-[var(--sidebar-muted)]">Last scan: {formatDateTime(latestRun?.run_at)}</p>
          </div>
          <button
            type="button"
            disabled={scanning}
            onClick={() => handleScan()}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-ink)] shadow-sm transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${scanning && scanningId === "all" ? "animate-spin" : ""}`} />
            {scanning && scanningId === "all" ? "Scanning Feeds..." : "Scan All Now"}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 px-4 py-6 sm:px-8 lg:py-8">
        <div className="mx-auto max-w-6xl">
          {/* Top Bar */}
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-bold text-[var(--ink)] sm:text-2xl">
                {activeTab === "topics" && "Recommended Blog & Content Topics"}
                {activeTab === "trends" && "Global AEC & BIM Industry Trends"}
                {activeTab === "articles" && "Competitor Blog Radar"}
                {activeTab === "competitors" && "Tracked Competitors & LinkedIn"}
                {activeTab === "activity" && "Automated Scan History"}
              </h2>
              <p className="text-sm text-[var(--ink-2)]">
                {activeTab === "topics" &&
                  "Prioritized by competitor momentum. Open any card to inspect the starter outline and competitor triggers."}
                {activeTab === "trends" &&
                  "What is actively driving global AEC demand right now—paired with high-intent article ideas competitors miss."}
                {activeTab === "articles" &&
                  "Browse newly published competitor posts, filter by cluster or date, and export to CSV."}
                {activeTab === "competitors" &&
                  "Add new competitor websites, edit LinkedIn/RSS links, or pause monitoring anytime."}
                {activeTab === "activity" &&
                  "History of manual and daily GitHub Actions scans."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportMarkdown}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--ink-2)] shadow-sm transition hover:border-[var(--border-strong)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
              >
                <Download className="h-3.5 w-3.5" />
                Export MD
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--ink-2)] shadow-sm transition hover:border-[var(--border-strong)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
              >
                <FileText className="h-3.5 w-3.5" />
                Export CSV
              </button>
            </div>
          </div>

          {/* Toast */}
          {toast && (
            <div
              className={`mb-5 flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-medium shadow-sm ${
                toast.tone === "ok"
                  ? "border-[var(--border)] bg-[var(--success-soft)] text-[var(--success)]"
                  : toast.tone === "warn"
                    ? "border-[var(--border)] bg-[var(--highlight-soft)] text-[var(--highlight-ink)]"
                    : "border-rose-500/30 bg-rose-500/10 text-rose-500"
              }`}
            >
              <span>{toast.text}</span>
              <button type="button" onClick={() => setToast(null)} className="ml-3 opacity-60 hover:opacity-100">
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* KPI Strip */}
          <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
              <p className="text-xs font-medium text-[var(--ink-3)]">Active Competitors</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--ink)]">
                {enabledCount}
                <span className="text-sm font-normal text-[var(--ink-3)]"> / {store.competitors.length}</span>
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
              <p className="text-xs font-medium text-[var(--ink-3)]">Tracked Posts</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--ink)]">{store.articles.length}</p>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
              <p className="text-xs font-medium text-[var(--ink-3)]">New in Last Scan</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--success)]">{newCount}</p>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
              <p className="text-xs font-medium text-[var(--ink-3)]">Planned / Published</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--accent)]">{plannedOrPublished}</p>
            </div>
          </section>

          {/* TAB 1: TOPIC SUGGESTIONS */}
          {activeTab === "topics" && (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1 sm:max-w-xs">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--ink-3)]" />
                  <input
                    type="search"
                    value={topicSearch}
                    onChange={(e) => setTopicSearch(e.target.value)}
                    placeholder="Filter topic clusters or audiences..."
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] py-1.5 pl-9 pr-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-3)] outline-none focus:border-[var(--accent)] focus:bg-[var(--surface)]"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(["active", "idea", "planned", "published", "all"] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setTopicStatusFilter(st)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                        topicStatusFilter === st
                          ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                          : "bg-[var(--surface-2)] text-[var(--ink-2)] hover:text-[var(--ink)]"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {filteredSuggestions.map((s) => {
                  const pct = Math.min(100, Math.round((s.competitor_count / Math.max(1, enabledCount)) * 100));
                  return (
                    <article
                      key={s.cluster}
                      className="flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm transition hover:border-[var(--border-strong)] hover:shadow-md"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--accent)]">
                            <Sparkles className="h-3.5 w-3.5" />
                            {s.competitor_count} competitor{s.competitor_count > 1 ? "s" : ""} · {s.article_count} posts
                            {s.new_count > 0 && (
                              <span className="ml-1 rounded-full bg-[var(--highlight)] px-1.5 py-0.2 text-[10px] font-bold text-white">
                                {s.new_count} NEW
                              </span>
                            )}
                          </span>
                          <select
                            aria-label={`Status for ${s.cluster}`}
                            value={s.status}
                            onChange={(e) =>
                              handleSaveTopic(s.cluster, e.target.value as TopicStatus, s.notes)
                            }
                            className={`rounded-lg border px-2.5 py-1 text-xs font-semibold capitalize outline-none ${STATUS_BADGE[s.status]}`}
                          >
                            <option value="idea">Idea</option>
                            <option value="planned">Planned</option>
                            <option value="published">Published</option>
                            <option value="dismissed">Dismissed</option>
                          </select>
                        </div>

                        <h3 className="mt-3 text-lg font-bold text-[var(--ink)]">{s.cluster}</h3>
                        <p className="mt-0.5 text-xs text-[var(--ink-3)]">Audience: {s.target_audience}</p>

                        {/* Momentum Bar */}
                        <div className="mt-3">
                          <div className="mb-1 flex justify-between text-[11px] font-medium text-[var(--ink-3)]">
                            <span>Competitor Coverage</span>
                            <span>{pct}% of active rivals</span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
                            <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${pct}%` }} />
                          </div>
                        </div>

                        <div className="mt-4 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-3)]">
                              Top Title Idea
                            </p>
                            <UniquenessBadge check={s.title_uniqueness?.[0]} />
                          </div>
                          <p className="mt-1 text-sm font-semibold text-[var(--ink)]">{s.suggested_titles[0]}</p>
                        </div>

                        <p className="mt-3 text-xs leading-relaxed text-[var(--ink-2)]">
                          <strong className="text-[var(--ink)]">Strategic Angle:</strong> {s.differentiation_angle}
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3">
                        <button
                          type="button"
                          onClick={() => copyBriefPrompt(s)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-2)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
                        >
                          {copiedKey === `prompt:${s.cluster}` ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-[var(--success)]" /> Copied Prompt
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" /> Copy Brief Prompt
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => openBriefDrawer(s)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
                        >
                          Open Brief &amp; Sources
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 1B: INDUSTRY TRENDS & IDEAS */}
          {activeTab === "trends" && (
            <div className="space-y-5">
              <div className="flex flex-col gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1 sm:max-w-xs">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--ink-3)]" />
                  <input
                    type="search"
                    value={trendSearch}
                    onChange={(e) => setTrendSearch(e.target.value)}
                    placeholder="Search AEC trends or article ideas..."
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] py-1.5 pl-9 pr-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-3)] outline-none focus:border-[var(--accent)] focus:bg-[var(--surface)]"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(["all", "Surging", "High Growth", "Steady Mandate"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setTrendMomentumFilter(m)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        trendMomentumFilter === m
                          ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                          : "bg-[var(--surface-2)] text-[var(--ink-2)] hover:text-[var(--ink)]"
                      }`}
                    >
                      {m === "all" ? "All Momentum" : m}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-5">
                {filteredTrends.map((trend) => {
                  const momentumCls =
                    trend.momentum === "Surging"
                      ? "bg-[var(--highlight-soft)] text-[var(--highlight-ink)] border-[var(--border)]"
                      : trend.momentum === "High Growth"
                        ? "bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--border)]"
                        : "bg-[var(--surface-2)] text-[var(--ink-2)] border-[var(--border)]";
                  return (
                    <section
                      key={trend.id}
                      className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${momentumCls}`}
                            >
                              <TrendingUp className="h-3.5 w-3.5" />
                              {trend.momentum}
                            </span>
                            <span className="rounded-full bg-[var(--surface-2)] px-2.5 py-0.5 text-xs font-medium text-[var(--ink-2)]">
                              {trend.category}
                            </span>
                            <span className="rounded-full bg-[var(--success-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--success)]">
                              {trend.competitor_post_count} competitor post(s) tracked
                            </span>
                          </div>
                          <h3 className="mt-2 text-lg font-bold text-[var(--ink)]">{trend.title}</h3>
                        </div>
                      </div>

                      <div className="mt-3 grid gap-3 md:grid-cols-2">
                        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3 text-xs leading-relaxed text-[var(--ink-2)]">
                          <p className="font-semibold uppercase tracking-wider text-[var(--ink-3)]">
                            Why It&apos;s Trending Globally
                          </p>
                          <p className="mt-1">{trend.why_trending}</p>
                        </div>
                        <div className="rounded-lg border border-[var(--border)] bg-[var(--highlight-soft)] p-3 text-xs leading-relaxed text-[var(--ink)]">
                          <p className="font-semibold uppercase tracking-wider text-[var(--highlight-ink)]">
                            Competitor Gap (How to Win)
                          </p>
                          <p className="mt-1">{trend.competitor_gap}</p>
                        </div>
                      </div>

                      <div className="mt-4">
                        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-3)]">
                          Ready-to-Publish Content Ideas
                        </p>
                        <div className="mt-2 grid gap-3 lg:grid-cols-3">
                          {trend.article_ideas.map((idea) => {
                            const ideaPrompt = [
                              `Write a technical AEC/BIM article for a global audience:`,
                              `Title: ${idea.title}`,
                              `Industry Trend: ${trend.title}`,
                              `Target Buyer: ${idea.target_buyer}`,
                              `Intent: ${idea.intent}`,
                              `Strategic Angle: ${idea.angle}`,
                              `Gap to Exploit: ${trend.competitor_gap}`,
                            ].join("\n");
                            const copyId = `trend:${idea.title}`;
                            return (
                              <div
                                key={idea.title}
                                className="flex flex-col justify-between rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3.5 transition hover:border-[var(--border-strong)]"
                              >
                                <div>
                                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                                    <span
                                      className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                                        idea.intent.startsWith("BOFU")
                                          ? "bg-[var(--success-soft)] text-[var(--success)]"
                                          : "bg-[var(--accent-soft)] text-[var(--accent)]"
                                      }`}
                                    >
                                      {idea.intent}
                                    </span>
                                    <UniquenessBadge check={idea.uniqueness} />
                                  </div>
                                  <h4 className="mt-2 text-sm font-semibold leading-snug text-[var(--ink)]">
                                    {idea.title}
                                  </h4>
                                  <p className="mt-1.5 text-xs text-[var(--ink-3)]">
                                    <strong className="text-[var(--ink-2)]">Buyer:</strong> {idea.target_buyer}
                                  </p>
                                  <p className="mt-1 text-xs leading-relaxed text-[var(--ink-2)]">{idea.angle}</p>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => copyText(copyId, ideaPrompt)}
                                  className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-2)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
                                >
                                  {copiedKey === copyId ? (
                                    <>
                                      <Check className="h-3.5 w-3.5 text-[var(--success)]" /> Copied Brief!
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3.5 w-3.5" /> Copy Idea Brief
                                    </>
                                  )}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {trend.related_articles.length > 0 && (
                        <details className="mt-4 border-t border-[var(--border)] pt-3 text-xs text-[var(--ink-3)]">
                          <summary className="cursor-pointer font-semibold text-[var(--ink-2)] hover:text-[var(--accent)]">
                            Related Competitor Posts ({trend.related_articles.length} shown ·{" "}
                            {trend.competitors_covering.join(", ")})
                          </summary>
                          <ul className="mt-2 space-y-1.5">
                            {trend.related_articles.map((art) => (
                              <li key={art.url} className="flex flex-wrap items-center justify-between gap-2">
                                <a
                                  href={art.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:underline"
                                >
                                  {art.title}
                                  <ArrowUpRight className="h-3 w-3 shrink-0" />
                                </a>
                                <span className="text-[var(--ink-3)]">
                                  {art.competitor_name} · {shortDate(art.published_at)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                    </section>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: BLOG RADAR FEED */}
          {activeTab === "articles" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-sm">
                <div className="relative min-w-[220px] flex-1">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--ink-3)]" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search titles, summaries, topics..."
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] py-1.5 pl-9 pr-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-3)] outline-none focus:border-[var(--accent)] focus:bg-[var(--surface)]"
                  />
                </div>

                <select
                  value={selectedCompetitor}
                  onChange={(e) => setSelectedCompetitor(e.target.value)}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-sm text-[var(--ink)] outline-none focus:border-[var(--accent)]"
                >
                  <option value="all">All Competitors</option>
                  {store.competitors.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>

                <select
                  value={selectedCluster}
                  onChange={(e) => setSelectedCluster(e.target.value)}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-sm text-[var(--ink)] outline-none focus:border-[var(--accent)]"
                >
                  <option value="all">All Clusters</option>
                  {clusters.map((cl) => (
                    <option key={cl} value={cl}>{cl}</option>
                  ))}
                </select>

                <select
                  value={selectedSource}
                  onChange={(e) => setSelectedSource(e.target.value as "all" | "website" | "linkedin")}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-sm text-[var(--ink)] outline-none focus:border-[var(--accent)]"
                >
                  <option value="all">All Sources</option>
                  <option value="website">Website Blogs</option>
                  <option value="linkedin">LinkedIn Articles</option>
                </select>

                <select
                  value={dateWindow}
                  onChange={(e) => setDateWindow(e.target.value as "all" | "7" | "30" | "90")}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-sm text-[var(--ink)] outline-none focus:border-[var(--accent)]"
                >
                  <option value="all">All Dates</option>
                  <option value="7">Last 7 Days</option>
                  <option value="30">Last 30 Days</option>
                  <option value="90">Last 90 Days</option>
                </select>

                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)]">
                  <input
                    type="checkbox"
                    checked={onlyNew}
                    onChange={(e) => setOnlyNew(e.target.checked)}
                    className="h-3.5 w-3.5 rounded accent-[var(--accent)]"
                  />
                  New Only
                </label>
              </div>

              <div className="space-y-2.5">
                {filteredArticles.map((art) => (
                  <article
                    key={art.url}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm transition hover:border-[var(--border-strong)]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold text-[var(--ink)]">{art.competitor_name}</span>
                        <span className="text-[var(--ink-3)]">•</span>
                        <span className="tabular-nums text-[var(--ink-3)]">{shortDate(art.published_at)}</span>
                        <span className="rounded-full bg-[var(--surface-2)] px-2.5 py-0.5 font-medium text-[var(--ink-2)]">
                          {art.topic_cluster}
                        </span>
                        {art.source_type === "linkedin" && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                            <Linkedin className="h-3 w-3" />
                            LinkedIn
                          </span>
                        )}
                        {art.is_new_in_last_run && (
                          <span className="rounded-full bg-[var(--highlight)] px-2 py-0.5 text-[10px] font-bold text-white">
                            NEW
                          </span>
                        )}
                      </div>
                      <a
                        href={art.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
                      >
                        Read Post <ArrowUpRight className="h-3.5 w-3.5" />
                      </a>
                    </div>
                    <h3 className="mt-1.5 text-base font-semibold text-[var(--ink)]">
                      <a href={art.url} target="_blank" rel="noopener noreferrer" className="hover:text-[var(--accent)]">
                        {art.title}
                      </a>
                    </h3>
                    {art.summary && (
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--ink-2)]">{art.summary}</p>
                    )}
                  </article>
                ))}
                {filteredArticles.length === 0 && (
                  <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-10 text-center text-sm text-[var(--ink-3)]">
                    No articles match your current filters.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: COMPETITORS & LINKEDIN */}
          {activeTab === "competitors" && (
            <div className="space-y-6">
              <form
                onSubmit={handleAddCompetitor}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm"
              >
                <h3 className="text-base font-bold text-[var(--ink)]">Add New Competitor</h3>
                <p className="mt-0.5 text-xs text-[var(--ink-3)]">
                  Paste any website URL — auto-discovers RSS feed, sitemap, blog path, and LinkedIn company page.
                </p>
                <div className="mt-4 grid gap-3 md:grid-cols-4">
                  <input
                    type="text"
                    required
                    value={newUrl}
                    onChange={(e) => setNewUrl(e.target.value)}
                    placeholder="https://competitor.com"
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--ink-3)] outline-none focus:border-[var(--accent)] focus:bg-[var(--surface)] md:col-span-2"
                  />
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Display Name (optional)"
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--ink-3)] outline-none focus:border-[var(--accent)] focus:bg-[var(--surface)]"
                  />
                  <button
                    type="submit"
                    disabled={addingComp}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-ink)] transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
                  >
                    <Plus className="h-4 w-4" />
                    {addingComp ? "Probing..." : "Add Competitor"}
                  </button>
                </div>
                <input
                  type="text"
                  value={newLinkedin}
                  onChange={(e) => setNewLinkedin(e.target.value)}
                  placeholder="Optional LinkedIn Company URL (e.g. https://www.linkedin.com/company/...)"
                  className="mt-3 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--ink-3)] outline-none focus:border-[var(--accent)] focus:bg-[var(--surface)]"
                />
              </form>

              <div className="grid gap-4 md:grid-cols-2">
                {store.competitors.map((comp) => {
                  const count = store.articles.filter((a) => a.competitor_id === comp.id).length;
                  const active = comp.enabled !== false;
                  const isEditing = editingCompId === comp.id;

                  return (
                    <div
                      key={comp.id}
                      className={`rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm transition ${
                        active ? "" : "opacity-65"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`h-2 w-2 rounded-full ${
                                !active ? "bg-[var(--ink-3)]" : comp.last_error ? "bg-rose-500" : "bg-[var(--success)]"
                              }`}
                            />
                            <h4 className="text-base font-bold text-[var(--ink)]">{comp.name}</h4>
                          </div>
                          <p className="mt-0.5 text-xs text-[var(--ink-3)]">
                            {count} posts · Last scan: {shortDate(comp.last_scanned_at)}
                          </p>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => (isEditing ? setEditingCompId(null) : startEditCompetitor(comp))}
                            title="Edit links"
                            className="rounded-lg border border-[var(--border)] p-1.5 text-[var(--ink-2)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={scanning}
                            onClick={() => handleScan(comp.id)}
                            title="Scan this competitor"
                            className="rounded-lg border border-[var(--border)] p-1.5 text-[var(--ink-2)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
                          >
                            <RefreshCw
                              className={`h-3.5 w-3.5 ${
                                scanning && scanningId === comp.id ? "animate-spin text-[var(--accent)]" : ""
                              }`}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleCompetitor(comp)}
                            title={active ? "Pause monitoring" : "Resume monitoring"}
                            className="rounded-lg border border-[var(--border)] p-1.5 text-[var(--ink-2)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
                          >
                            {active ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 text-[var(--success)]" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCompetitor(comp)}
                            title="Remove competitor"
                            className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-500 hover:bg-rose-500/20"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {isEditing ? (
                        <div className="mt-3 space-y-2 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3">
                          <input
                            type="text"
                            value={editCompName}
                            onChange={(e) => setEditCompName(e.target.value)}
                            placeholder="Competitor name"
                            className="w-full rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--ink)]"
                          />
                          <input
                            type="text"
                            value={editCompFeed}
                            onChange={(e) => setEditCompFeed(e.target.value)}
                            placeholder="RSS Feed URL (optional)"
                            className="w-full rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--ink)]"
                          />
                          <input
                            type="text"
                            value={editCompLinkedin}
                            onChange={(e) => setEditCompLinkedin(e.target.value)}
                            placeholder="LinkedIn Company URL"
                            className="w-full rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--ink)]"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingCompId(null)}
                              className="rounded px-2.5 py-1 text-xs font-medium text-[var(--ink-2)] hover:bg-[var(--surface)]"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => saveEditCompetitor(comp.id)}
                              className="inline-flex items-center gap-1 rounded bg-[var(--accent)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
                            >
                              <Save className="h-3 w-3" /> Save
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-3 flex flex-wrap gap-2 text-xs">
                          <a
                            href={comp.site_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 font-medium text-[var(--ink-2)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
                          >
                            <Globe className="h-3.5 w-3.5" /> Website
                          </a>
                          {comp.feed_url ? (
                            <a
                              href={comp.feed_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--success-soft)] px-2.5 py-1 font-medium text-[var(--success)]"
                            >
                              <Rss className="h-3.5 w-3.5" /> RSS Feed
                            </a>
                          ) : (
                            <span className="inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 font-medium text-[var(--ink-3)]">
                              Sitemap + Blog
                            </span>
                          )}
                          {comp.linkedin_url && (
                            <a
                              href={comp.linkedin_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--accent-soft)] px-2.5 py-1 font-medium text-[var(--accent)] hover:opacity-90"
                            >
                              <Linkedin className="h-3.5 w-3.5" /> LinkedIn
                            </a>
                          )}
                        </div>
                      )}

                      {comp.last_error && (
                        <p className="mt-2 flex items-center gap-1.5 rounded-md bg-rose-500/10 px-2.5 py-1.5 text-xs text-rose-500">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> {comp.last_error}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: SCAN HISTORY */}
          {activeTab === "activity" && (
            <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[var(--border)] bg-[var(--surface-2)] text-xs font-semibold uppercase text-[var(--ink-3)]">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Posts Fetched</th>
                    <th className="px-4 py-3">New Discovered</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {store.runs.map((r, i) => (
                    <tr key={`${r.run_at}-${i}`} className="hover:bg-[var(--surface-2)]">
                      <td className="px-4 py-3 text-[var(--ink-2)]">{formatDateTime(r.run_at)}</td>
                      <td className="px-4 py-3 tabular-nums font-medium text-[var(--ink)]">{r.total_fetched}</td>
                      <td className="px-4 py-3 tabular-nums font-semibold text-[var(--success)]">{r.new_articles}</td>
                      <td className="px-4 py-3">
                        {r.errors?.length ? (
                          <span className="rounded-full bg-[var(--highlight-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--highlight-ink)]">
                            {r.errors.length} warning(s)
                          </span>
                        ) : (
                          <span className="rounded-full bg-[var(--success-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--success)]">
                            Healthy
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* Slide-Over Topic Brief & Outline Drawer */}
      {activeDrawerTopic && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-[1px]">
          <div className="flex h-full w-full max-w-xl flex-col border-l border-[var(--border)] bg-[var(--surface)] shadow-2xl">
            <div className="flex items-start justify-between border-b border-[var(--border)] px-6 py-4">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
                  Content Brief Builder
                </span>
                <h3 className="mt-0.5 text-lg font-bold text-[var(--ink)]">{activeDrawerTopic.cluster}</h3>
              </div>
              <button
                type="button"
                onClick={() => setDrawerCluster(null)}
                className="rounded-lg p-1.5 text-[var(--ink-3)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-3)]">
                  Suggested Titles (Click to Copy)
                </p>
                <div className="mt-2 space-y-2">
                  {activeDrawerTopic.suggested_titles.map((title, idx) => {
                    const uq = activeDrawerTopic.title_uniqueness?.[idx];
                    return (
                      <div key={title} className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-2.5">
                        <button
                          type="button"
                          onClick={() => copyText(`title:${title}`, title)}
                          className="flex w-full items-center justify-between gap-2 text-left text-sm font-medium text-[var(--ink)] hover:text-[var(--accent)]"
                        >
                          <span>{title}</span>
                          {copiedKey === `title:${title}` ? (
                            <Check className="h-4 w-4 shrink-0 text-[var(--success)]" />
                          ) : (
                            <Copy className="h-4 w-4 shrink-0 text-[var(--ink-3)]" />
                          )}
                        </button>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-[var(--ink-3)]">
                          <UniquenessBadge check={uq} />
                          {uq?.closest_article && (
                            <span className="truncate">
                              Closest: &ldquo;{uq.closest_article.title}&rdquo; ({uq.closest_article.competitor_name})
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border)] bg-[var(--accent-soft)] p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
                  Differentiation Angle ({store.target_company.name})
                </p>
                <p className="mt-1 text-sm text-[var(--ink)]">{activeDrawerTopic.differentiation_angle}</p>
                <p className="mt-2 text-xs text-[var(--ink-2)]">
                  <strong>Target Audience:</strong> {activeDrawerTopic.target_audience}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-3)]">
                  Starter H2 Outline
                </p>
                <ol className="mt-2 space-y-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3 text-sm text-[var(--ink-2)]">
                  {activeDrawerTopic.starter_outline.map((item, i) => (
                    <li key={item} className="flex gap-2">
                      <span className="font-semibold text-[var(--accent)]">{i + 1}.</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-3)]">
                  Competitor Articles ({activeDrawerTopic.source_articles.length})
                </p>
                <ul className="mt-2 space-y-2">
                  {activeDrawerTopic.source_articles.map((art) => (
                    <li
                      key={art.url}
                      className="rounded-lg border border-[var(--border)] p-2.5 text-xs hover:border-[var(--border-strong)]"
                    >
                      <a
                        href={art.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[var(--accent)] hover:underline"
                      >
                        {art.title}
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                      </a>
                      <p className="mt-0.5 text-[var(--ink-3)]">
                        {art.competitor_name} · {shortDate(art.published_at)}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-3)]">
                  Team Notes / Assigned Writer
                </label>
                <textarea
                  rows={3}
                  value={drawerNotes}
                  onChange={(e) => setDrawerNotes(e.target.value)}
                  placeholder="Add keywords, target publish date, or writer notes..."
                  className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-3)] outline-none focus:border-[var(--accent)] focus:bg-[var(--surface)]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--surface-2)] px-6 py-4">
              <button
                type="button"
                onClick={() => copyBriefPrompt(activeDrawerTopic)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--ink-2)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
              >
                {copiedKey === `prompt:${activeDrawerTopic.cluster}` ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[var(--success)]" /> Copied!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> Copy AI Brief Prompt
                  </>
                )}
              </button>

              <div className="flex items-center gap-2">
                <select
                  value={activeDrawerTopic.status}
                  onChange={(e) =>
                    handleSaveTopic(activeDrawerTopic.cluster, e.target.value as TopicStatus, drawerNotes)
                  }
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold capitalize outline-none ${STATUS_BADGE[activeDrawerTopic.status]}`}
                >
                  <option value="idea">Idea</option>
                  <option value="planned">Planned</option>
                  <option value="published">Published</option>
                  <option value="dismissed">Dismissed</option>
                </select>
                <button
                  type="button"
                  disabled={savingTopic}
                  onClick={() =>
                    handleSaveTopic(activeDrawerTopic.cluster, activeDrawerTopic.status, drawerNotes)
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingTopic ? "Saving..." : "Save Notes"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
