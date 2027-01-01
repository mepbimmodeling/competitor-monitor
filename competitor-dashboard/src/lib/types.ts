export type TopicStatus = "idea" | "planned" | "published" | "dismissed";

export interface TargetCompany {
  name: string;
  website: string;
  focus_markets: string[];
  core_services: string[];
  differentiators: string[];
}

export interface Competitor {
  id: string;
  name: string;
  site_url: string;
  feed_url: string | null;
  sitemap_url: string | null;
  blog_url: string | null;
  article_url_contains?: string;
  linkedin_url: string | null;
  linkedin_query?: string | null;
  enabled: boolean;
  last_scanned_at?: string | null;
  last_error?: string | null;
}

export interface Article {
  url: string;
  competitor_id: string;
  competitor_name: string;
  title: string;
  published_at: string;
  discovered_at: string;
  source_type: "rss" | "atom" | "sitemap+blog" | "linkedin" | "manual";
  categories: string[];
  summary: string;
  topic_cluster: string;
  is_new_in_last_run?: boolean;
}

export interface ScanRun {
  run_at: string;
  total_fetched: number;
  new_articles: number;
  errors: Array<{ competitor: string; error: string }>;
}

export interface TopicWorkflowEntry {
  cluster: string;
  status: TopicStatus;
  notes?: string;
  updated_at: string;
}

export interface MonitorStore {
  target_company: TargetCompany;
  competitors: Competitor[];
  articles: Article[];
  runs: ScanRun[];
  topic_workflow: Record<string, TopicWorkflowEntry>;
}

export interface UniquenessCheck {
  status: "unique" | "distinct_angle" | "overlap_warning";
  max_overlap_pct: number;
  shared_terms: string[];
  closest_article?: {
    title: string;
    url: string;
    competitor_name: string;
  };
}

export interface TopicSuggestion {
  cluster: string;
  competitor_count: number;
  article_count: number;
  new_count: number;
  competitors_active: string[];
  suggested_titles: string[];
  title_uniqueness: UniquenessCheck[];
  reactive_idea: string;
  differentiation_angle: string;
  target_audience: string;
  starter_outline: string[];
  source_articles: Article[];
  status: TopicStatus;
  notes?: string;
}

export interface IndustryTrendIdea {
  title: string;
  target_buyer: string;
  intent: "BOFU · Lead Gen" | "MOFU · Authority";
  angle: string;
  uniqueness?: UniquenessCheck;
}

export interface IndustryTrend {
  id: string;
  title: string;
  category: string;
  momentum: "Surging" | "High Growth" | "Steady Mandate";
  why_trending: string;
  competitor_gap: string;
  matching_clusters: string[];
  article_ideas: IndustryTrendIdea[];
}
