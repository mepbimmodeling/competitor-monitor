import { checkTitleUniqueness } from "./uniqueness";
import type { Article, TargetCompany, TopicStatus, TopicSuggestion, TopicWorkflowEntry } from "./types";

export interface TopicClusterDef {
  name: string;
  keywords: string[];
  differentiation_angle: string;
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
    differentiation_angle:
      "Skip generic 'what is Scan-to-BIM' intros—focus on point cloud density vs. modeling tolerance (mm/inch), LoA/LOD pricing trade-offs, and QA for active brownfield retrofits.",
    target_audience: "Laser Scanning Surveyors, Renovation Architects, Facility Owners",
    suggested_formats: [
      "LoA vs. LOD Accuracy Matrix: Preventing Over-Modeling Costs in Point Cloud Projects",
      "E57/RCP Point Cloud Handoff Standards: Fixing Coordinate Drift & Level Misalignment",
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
    differentiation_angle:
      "Target real field pain points: false-positive clash filtering, sloped gravity piping vs. structural steel, hanger/maintenance clearance rules, and reducing MEP RFIs.",
    target_audience: "MEP Consultants, Design-Build Subcontractors, VDC Coordinators",
    suggested_formats: [
      "Zero-Noise Clash Detection: Filtering False Positives in Navisworks Before Sign-Off",
      "Plant Room, Riser & Sloped-Pipe Coordination Playbook for High-Density MEP",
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
    differentiation_angle:
      "Avoid AI hype—show verifiable Revit/Dynamo/API automation workflows for sheet creation, parameter auditing, and clash grouping where human QA remains essential.",
    target_audience: "BIM Managers, Computational Designers, VDC Directors",
    suggested_formats: [
      "AI & Dynamo in Production BIM: Where Automation Cuts Hours vs. Where Human QA Wins",
      "5 Practical Revit & Dynamo Audits That Prevent Corrupt Deliverables Before Issue",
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
    differentiation_angle:
      "Speak directly to schedule-driven hyperscale and cleanroom delivery: liquid cooling / busway routing, white-space rack coordination, and modular MEP skids.",
    target_audience: "Hyperscale Developers, Mission-Critical MEP Engineers, EPC Contractors",
    suggested_formats: [
      "Liquid Cooling, High-Density Power & Busway Coordination for AI Facilities",
      "Chiller Plant & MEP Skid Tie-In Modeling: Eliminating Field Rework in Live Upgrades",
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
    differentiation_angle:
      "Bridge the design-to-fabrication gap: BIMForum LOD 350 vs. LOD 400 connection rules, Revit-to-Tekla IFC round-tripping, and rebar congestion clash checks.",
    target_audience: "Structural Engineers, Steel Detailers, Precast & LGS Manufacturers",
    suggested_formats: [
      "Connection Detailing, Embed Plates & Rebar Congestion: Pre-Release Structural Audits",
      "Revit-to-Tekla Interoperability Playbook: Preventing Steel & Rebar Data Loss",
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
    differentiation_angle:
      "Demystify asset handover globally: separating marketing 'digital twin' buzzwords from clean COBie / IFC asset schemas, BMS tagging, and maintainable LOD 500 models.",
    target_audience: "Asset Owners, Facility Management Directors, Program Managers",
    suggested_formats: [
      "From LOD 500 As-Built to Operational Digital Twin: Clean COBie & Asset Data Handover",
      "4D Sequencing & 5D Quantity Takeoffs: When Model Granularity Pays Off (and When It Doesn't)",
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
    differentiation_angle:
      "Focus on buyer risk reduction: NDA/IP security, CDE naming conventions, low-poly parametric Revit families (zero file bloat), and dedicated pod QA benchmarks.",
    target_audience: "Architecture Principals, Engineering Partners, Millwork & Fit-Out Contractors",
    suggested_formats: [
      "Manufacturer Content QA Specs: Geometry Budgets, Shared Parameters & OmniClass Tagging",
      "Scaling Multi-Discipline CD Production Pods Without Compromising Model Hygiene",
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
    differentiation_angle:
      "Make international standards actionable: practical ISO 19650 BEP templates, OpenBIM IFC 4.3 workflows, DfMA tolerance rules, and BIM-driven embodied carbon checks.",
    target_audience: "BIM Leads, Sustainability Engineers, Public & Private Tender Teams",
    suggested_formats: [
      "MIDP, TIDP & CDE Container Rules: Making Multi-Vendor Model Federation Work",
      "Coordinated QTOs for Early-Stage Embodied Carbon & DfMA Optimization",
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
      ? [...meta.suggested_formats]
      : [
          `Practical Buyer's Guide: ${newest.title.split(":")[0]} (Scope, Tolerances & ROI)`,
          `Avoiding Costly RFIs in ${newest.title.split(":")[0]}: Field-Tested QA Checklist`,
        ];

    const diffAngle =
      meta?.differentiation_angle ??
      "Move past high-level definitions—publish real deliverable tables, ISO 19650 / BIMForum LOD specs, and quantifiable RFI savings.";
    const audience = meta?.target_audience ?? "Architects, Contractors & VDC Managers";
    const workflowEntry = workflow[clusterName];
    const status: TopicStatus = workflowEntry?.status ?? "idea";
    const starterOutline = [
      `The real field bottleneck in ${clusterName} (and why generic models fail)`,
      `Technical specs: LOD/LoA tolerances, file formats & QA benchmarks`,
      `Workflow breakdown: Multi-disciplinary coordination & clash prevention`,
      `Buyer RFP checklist: How to scope deliverables, timelines & accountability`,
    ];

    return {
      cluster: clusterName,
      competitor_count: activeComps.length,
      article_count: sorted.length,
      new_count: sorted.filter((i) => i.is_new_in_last_run).length,
      competitors_active: activeComps,
      suggested_titles: suggestedTitles,
      title_uniqueness: suggestedTitles.map((t) => checkTitleUniqueness(t, articles)),
      reactive_idea: `Beat "${newest.title.slice(0, 72)}" by adding exact tolerance tables, sample deliverable screenshots, and RFI reduction math.`,
      differentiation_angle: diffAngle,
      target_audience: audience,
      starter_outline: starterOutline,
      source_articles: sorted.slice(0, 6),
      status,
      notes: workflowEntry?.notes ?? "",
    };
  });
}
