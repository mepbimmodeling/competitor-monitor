import type { Article, TargetCompany, TopicStatus, TopicSuggestion, TopicWorkflowEntry } from "./types";

export interface TopicClusterDef {
  name: string;
  keywords: string[];
  uk_angle: string;
  target_audience: string;
  suggested_formats: [string, string];
}

export const TOPIC_CLUSTERS: TopicClusterDef[] = [
  {
    name: "Scan to BIM & Point Cloud",
    keywords: [
      "scan to bim",
      "scan-to-bim",
      "point cloud",
      "laser scanning",
      "lidar",
      "as-built",
      "as built",
      "reality capture",
      "e57",
      "rcp",
    ],
    uk_angle:
      "Highlight heritage/listed building retrofits, Golden Thread as-built accuracy, and LOD tolerances for UK refurbishment projects.",
    target_audience: "Surveyors, Heritage Architects, Main Contractors",
    suggested_formats: [
      "Tolerance & Pricing Guide (LOD 200 vs 300 vs 400)",
      "Point Cloud to Revit QA Checklist for UK Refurbishments",
    ],
  },
  {
    name: "MEP Coordination & Clash Detection",
    keywords: [
      "mep",
      "mepf",
      "clash detection",
      "navisworks",
      "hvac",
      "plumbing",
      "piping",
      "sloped pipe",
      "electrical",
      "fire protection",
      "ductwork",
      "coordination",
    ],
    uk_angle:
      "Focus on RIBA Stage 4 technical design coordination, plant room spatial constraints, and reducing RFIs on site.",
    target_audience: "MEP Consultants, M&E Subcontractors, BIM Coordinators",
    suggested_formats: [
      "Clash Resolution Playbook (Navisworks + Revit)",
      "Common Plant Room & Riser Coordination Mistakes in UK Projects",
    ],
  },
  {
    name: "AI, Automation & Dynamo in BIM",
    keywords: [
      "artificial intelligence",
      "ai",
      "automation",
      "generative",
      "dynamo",
      "script",
      "machine learning",
      "copilot",
      "parametric",
    ],
    uk_angle:
      "Show practical human-in-the-loop Dynamo/Revit automation workflows that save drafting hours without compromising ISO 19650 QA.",
    target_audience: "BIM Managers, Architectural Technologists, Design Leads",
    suggested_formats: [
      "Practical BIM Automation Workflows: Where AI Helps vs. Where Human QA Wins",
      "Top Dynamo Scripts for Revit QA & Sheet Setup",
    ],
  },
  {
    name: "Data Centers, Healthcare & Mission-Critical BIM",
    keywords: [
      "data center",
      "data centre",
      "healthcare",
      "hospital",
      "cleanroom",
      "industrial",
      "mission critical",
      "semiconductor",
      "pharma",
      "warehouse",
    ],
    uk_angle:
      "Connect to UK/European hyperscale data center expansion, NHS/healthcare modular MEP, and high-density cooling/power coordination.",
    target_audience: "Hyperscale Developers, Mission-Critical MEP Engineers, Design-Build Firms",
    suggested_formats: [
      "Zero-Downtime Scan-to-BIM & MEP Coordination Guide for Data Centers",
      "LOD 400 MEP Prefab Strategy for High-Density Facilities",
    ],
  },
  {
    name: "Structural BIM, Steel Detailing & Fabrication",
    keywords: [
      "structural",
      "steel",
      "rebar",
      "tekla",
      "lod 400",
      "lod 350",
      "shop drawing",
      "fabrication",
      "light gauge",
      "truss",
      "framing",
      "precast",
    ],
    uk_angle:
      "Align with Eurocode / BS standards, CE/UKCA steel fabrication deliverables, and architectural-to-structural BIM handoffs.",
    target_audience: "Structural Engineers, Steel Fabricators, Timber/LGS Manufacturers",
    suggested_formats: [
      "LOD 300 vs LOD 400 Fabrication Readiness Breakdown",
      "Revit-to-Tekla Interoperability Best Practices",
    ],
  },
  {
    name: "Digital Twins, 4D/5D BIM & Facility Management",
    keywords: [
      "digital twin",
      "facility management",
      "cobie",
      "4d",
      "5d",
      "6d",
      "asset management",
      "lifecycle",
      "iot",
      "twin",
      "lod 500",
    ],
    uk_angle:
      "Tie directly to UK Building Safety Act 'Golden Thread' asset handover, COBie UK validation, and operational FM readiness.",
    target_audience: "Asset Owners, FM Teams, Principal Contractors",
    suggested_formats: [
      "COBie & Golden Thread Handover Guide",
      "From As-Built LOD 500 Model to Operational Digital Twin",
    ],
  },
  {
    name: "CAD to BIM, Construction Docs & Outsourcing",
    keywords: [
      "cad to bim",
      "pdf to bim",
      "drafting",
      "construction document",
      "cd set",
      "permit",
      "outsourc",
      "millwork",
      "revit family",
      "families",
      "2d to 3d",
      "cost",
      "roi",
    ],
    uk_angle:
      "Address UK architecture practices facing capacity crunches—comparing in-house vs. dedicated UK-aligned Revit/CAD pods with strict NDA & ISO 19650 CDE workflows.",
    target_audience: "Architectural Practice Directors, Project Architects, Interior Fit-Out Firms",
    suggested_formats: [
      "Decision Guide: Scaling Revit Capacity Without Compromising QA",
      "How to Prepare a Clean CAD-to-BIM Brief (With Sample Checklist)",
    ],
  },
  {
    name: "Standards, Compliance & Sustainability",
    keywords: [
      "iso 19650",
      "bep",
      "execution plan",
      "compliance",
      "regulation",
      "sustainability",
      "net zero",
      "carbon",
      "energy",
      "green",
      "modular",
      "prefab",
      "dfma",
      "ifc",
      "openbim",
    ],
    uk_angle:
      "Emphasize embodied carbon tracking in BIM, PAS 2080 / Net Zero targets, OpenBIM IFC4, and practical BEP templates for UK tenders.",
    target_audience: "BIM Leads, Sustainability Consultants, Public-Sector Bidders",
    suggested_formats: [
      "Practical ISO 19650 BEP Walkthrough for Subcontractors",
      "Using BIM Quantities for Early-Stage Embodied Carbon Checks",
    ],
  },
];

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function classifyTopic(title: string, summary: string, categories: string[]): string {
  const titleL = title.toLowerCase();
  const bodyL = `${summary} ${categories.join(" ")}`.toLowerCase();
  let bestName = "General BIM & AEC Insights";
  let bestScore = 0;

  for (const cluster of TOPIC_CLUSTERS) {
    let score = 0;
    for (const kw of cluster.keywords) {
      const re = new RegExp(`\\b${escapeRegex(kw.trim())}\\b`, "i");
      if (re.test(titleL)) {
        score += 3;
      } else if (re.test(bodyL)) {
        score += 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestName = cluster.name;
    }
  }
  return bestName;
}

export function buildTopicSuggestions(
  articles: Article[],
  targetCompany: TargetCompany,
  workflow: Record<string, TopicWorkflowEntry>,
  daysWindow = 120,
): TopicSuggestion[] {
  const cutoffMs = Date.now() - daysWindow * 24 * 60 * 60 * 1000;
  let recent = articles.filter((a) => {
    if (!a.published_at) return true;
    const t = Date.parse(a.published_at);
    return Number.isNaN(t) || t >= cutoffMs;
  });
  if (recent.length === 0) recent = articles;

  const grouped = new Map<string, Article[]>();
  for (const art of recent) {
    const list = grouped.get(art.topic_cluster) ?? [];
    list.push(art);
    grouped.set(art.topic_cluster, list);
  }

  const metaMap = new Map(TOPIC_CLUSTERS.map((c) => [c.name, c]));
  const brand = targetCompany.name || "Tesla CAD UK";

  const entries = Array.from(grouped.entries()).sort((a, b) => {
    const compDiff =
      new Set(b[1].map((x) => x.competitor_id)).size -
      new Set(a[1].map((x) => x.competitor_id)).size;
    if (compDiff !== 0) return compDiff;
    const newDiff =
      b[1].filter((x) => x.is_new_in_last_run).length -
      a[1].filter((x) => x.is_new_in_last_run).length;
    if (newDiff !== 0) return newDiff;
    return b[1].length - a[1].length;
  });

  return entries.map(([clusterName, items]) => {
    const sorted = [...items].sort((a, b) =>
      (b.published_at || "").localeCompare(a.published_at || ""),
    );
    const activeComps = Array.from(new Set(sorted.map((i) => i.competitor_name))).sort();
    const meta = metaMap.get(clusterName);
    const newest = sorted[0];

    const suggestedTitles = meta
      ? [
          `${meta.suggested_formats[0]} (${brand})`,
          `${meta.suggested_formats[1]}`,
        ]
      : [`2026 Buyer's Guide: ${newest.title.split(":")[0]} for UK AEC Teams`];

    const ukAngle =
      meta?.uk_angle ??
      "Localize the topic for UK RIBA stages, ISO 19650 compliance, and measurable ROI.";
    const audience = meta?.target_audience ?? "Architects, Contractors & BIM Managers";
    const workflowEntry = workflow[clusterName];
    const status: TopicStatus = workflowEntry?.status ?? "idea";
    const starterOutline = [
      `Why UK AEC teams are focusing on ${clusterName} right now`,
      `Core deliverables, LOD/tolerance benchmarks & common pitfalls`,
      `How ${brand} delivers this under ISO 19650 & RIBA stages`,
      `Pre-project brief checklist & turnaround expectations`,
    ];

    return {
      cluster: clusterName,
      competitor_count: activeComps.length,
      article_count: sorted.length,
      new_count: sorted.filter((i) => i.is_new_in_last_run).length,
      competitors_active: activeComps,
      suggested_titles: suggestedTitles,
      reactive_idea: `Counter-angle to "${newest.title.slice(0, 75)}": add UK RIBA tolerances, deliverable checklists, and real project benchmarks.`,
      uk_angle: ukAngle,
      target_audience: audience,
      starter_outline: starterOutline,
      source_articles: sorted.slice(0, 6),
      status,
      notes: workflowEntry?.notes ?? "",
    };
  });
}
