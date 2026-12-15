import { checkTitleUniqueness } from "./uniqueness";
import type { Article, IndustryTrend } from "./types";

export const GLOBAL_AEC_INDUSTRY_TRENDS: IndustryTrend[] = [
  {
    id: "ai-data-centers-liquid-cooling",
    title: "AI-Ready Data Centers & Liquid Cooling MEP Coordination",
    category: "Mission-Critical Infrastructure",
    momentum: "Surging",
    why_trending:
      "Global hyperscale and AI compute expansion is forcing extreme power and liquid-cooling densities into tight white-space footprints where a single day of construction delay costs hundreds of thousands.",
    competitor_gap:
      "Most competitors write high-level 'BIM for Data Centers' overviews, missing practical CDU/manifold routing, busway clearances, and phased live-facility retrofit workflows.",
    matching_clusters: ["Data Centers, Healthcare & Mission-Critical BIM", "Scan to BIM & Point Cloud"],
    article_ideas: [
      {
        title: "Liquid Cooling & High-Density Power Coordination in BIM: Solving Clearance Clashes Early",
        target_buyer: "Mission-Critical MEP Leads & Hyperscale GCs",
        intent: "BOFU · Lead Gen",
        angle: "Show exact rack-row, containment, and pipe-rack tolerance rules for zero-rework installation.",
      },
      {
        title: "Raised-Floor, Busway & CDU Clearance Rules for Phased Data Center Expansions",
        target_buyer: "Data Center Operators & Facility Engineers",
        intent: "BOFU · Lead Gen",
        angle: "Cover non-intrusive LiDAR scanning windows, point cloud registration accuracy, and tie-in verification.",
      },
      {
        title: "Pre-Assembled MEP Skid & White-Space Modularization for Rapid Capacity Rollouts",
        target_buyer: "Design-Build Contractors & Prefab Shops",
        intent: "MOFU · Authority",
        angle: "Explain how fabrication-grade coordination cuts site labor bottlenecks on tight speed-to-market schedules.",
      },
    ],
  },
  {
    id: "reality-capture-adaptive-reuse",
    title: "Brownfield Scan-to-BIM & Adaptive Reuse Reality Capture",
    category: "Reality Capture & Retrofits",
    momentum: "Surging",
    why_trending:
      "With commercial office conversions, industrial upgrades, and decarbonization retrofits booming worldwide, AEC firms are replacing manual tape surveys with terrestrial LiDAR + mobile mapping.",
    competitor_gap:
      "Competitor blogs rarely explain USIBD Level of Accuracy (LOA) vs. BIMForum LOD or how to clean noisy point clouds so architects don't inherit bloated Revit files.",
    matching_clusters: ["Scan to BIM & Point Cloud"],
    article_ideas: [
      {
        title: "LOA vs. LOD Accuracy Matrix: Preventing Over-Modeling Costs in Point Cloud Projects",
        target_buyer: "Survey Firms & Renovation Architects",
        intent: "BOFU · Lead Gen",
        angle: "Include a clear scope matrix comparing LOA 20/30/40 tolerances against modeling cost and turnaround.",
      },
      {
        title: "Out-of-Plumb Walls & Concealed MEP: Modeling Reality in Historic Commercial Conversions",
        target_buyer: "Architectural Principals & Developers",
        intent: "MOFU · Authority",
        angle: "Address out-of-plumb walls, concealed MEP assumptions, and deviation heatmaps.",
      },
      {
        title: "Point Cloud Registration & Deviation Heatmaps: Proving As-Built Accuracy to Owners",
        target_buyer: "Project Managers & MEP Retrofit Teams",
        intent: "BOFU · Lead Gen",
        angle: "Show how verifiable deviation tolerances prevent disputes between surveyors, modelers, and GCs.",
      },
    ],
  },
  {
    id: "lod400-prefab-dfma",
    title: "LOD 400 Fabrication Models, DfMA & Offsite MEP Spooling",
    category: "Fabrication & Prefabrication",
    momentum: "High Growth",
    why_trending:
      "Skilled trade shortages globally are pushing mechanical, electrical, and structural steel contractors toward offsite spooling, modular racks, and CNC-ready shop drawings.",
    competitor_gap:
      "Many outsourcing blogs confuse LOD 300 design models with LOD 400 fabrication models—buyers want proof you understand hanger loads, weld/flange gaps, and spool sheets.",
    matching_clusters: ["Structural BIM, Steel Detailing & Fabrication", "MEP Coordination & Clash Detection"],
    article_ideas: [
      {
        title: "Hanger Loads, Weld Gaps & Spool Sheets: Preparing Mechanical Models for Offsite Prefab",
        target_buyer: "M&E Subcontractors & Steel Fabricators",
        intent: "BOFU · Lead Gen",
        angle: "Break down valve/fitting specs, spool numbering, hanger spacing, and fabrication BOM accuracy.",
      },
      {
        title: "Curtain Wall Embeds, Slab-Edge Tolerances & Facade Fabrication Checklists",
        target_buyer: "Facade & Envelope Contractors",
        intent: "BOFU · Lead Gen",
        angle: "Highlight anchor embed coordination, thermal break details, and slab-edge tolerances.",
      },
      {
        title: "Revit-to-Tekla & Fabrication CADmep Workflows: Eliminating Translation Errors",
        target_buyer: "VDC Managers & Structural Detailers",
        intent: "MOFU · Authority",
        angle: "Cover shared coordinates, IFC export mapping, and connection responsibility matrices.",
      },
    ],
  },
  {
    id: "ai-qa-and-zero-noise-clashes",
    title: "AI-Assisted BIM QA, Dynamo Automation & Zero-Noise Clash Detection",
    category: "VDC Automation & AI",
    momentum: "High Growth",
    why_trending:
      "VDC teams are drowning in 10,000+ raw Navisworks clash alerts and repetitive Revit sheet/parameter cleanup. Practical automation + AI clash grouping is replacing manual grunt work.",
    competitor_gap:
      "Competitors post vague 'AI will transform construction' essays. Engineering leaders want concrete automation rules, Revit family performance budgets, and QA scripts.",
    matching_clusters: ["AI, Automation & Dynamo in BIM", "MEP Coordination & Clash Detection"],
    article_ideas: [
      {
        title: "Stopping Navisworks Clash Fatigue: Grouping, Tolerance Matrices & Sign-Off Workflows",
        target_buyer: "BIM Coordinators & GC VDC Managers",
        intent: "MOFU · Authority",
        angle: "Show a real clash priority matrix (hard vs. clearance vs. false positive) that cuts coordination meetings in half.",
      },
      {
        title: "Manufacturer Content QA Specs: Geometry Budgets, Shared Parameters & OmniClass Tagging",
        target_buyer: "Building Product Manufacturers & BIM Managers",
        intent: "BOFU · Lead Gen",
        angle: "Specify polygon/file-size ceilings, nested geometry rules, and LOD visibility settings.",
      },
      {
        title: "Automated Revit Model Health Audits: 8 Checks Before Every CDE Submission",
        target_buyer: "BIM Leads & Architectural Technologists",
        intent: "MOFU · Authority",
        angle: "Cover warnings, unplaced rooms, CAD import cleanup, and workset hygiene.",
      },
    ],
  },
  {
    id: "openbim-iso19650-cde",
    title: "OpenBIM (IFC 4.3), ISO 19650 & Multi-Platform CDE Governance",
    category: "Standards & Interoperability",
    momentum: "Steady Mandate",
    why_trending:
      "International public-sector and mega-project tenders increasingly mandate vendor-neutral OpenBIM (IFC) exchanges and structured ISO 19650 Common Data Environments across global teams.",
    competitor_gap:
      "Standards articles are usually dry textbook summaries. Teams desperately need practical, step-by-step BEP checklists and IFC property-mapping guides.",
    matching_clusters: ["Standards, Compliance & Sustainability", "General BIM & AEC Insights"],
    article_ideas: [
      {
        title: "MIDP, TIDP & CDE Container Rules: Making Multi-Vendor Model Federation Actually Work",
        target_buyer: "Project Directors & Lead Appointed Parties",
        intent: "MOFU · Authority",
        angle: "Translate TIDP/MIDP, container naming, and status codes into a repeatable weekly workflow.",
      },
      {
        title: "OpenBIM IFC Export Without Broken Geometry: Property Set Mapping Between Revit, Archicad & Tekla",
        target_buyer: "BIM Managers & Interoperability Leads",
        intent: "MOFU · Authority",
        angle: "Solve real coordinate, classification, and parameter-loss bugs during IFC handoffs.",
      },
      {
        title: "How to Vet an Outsourced BIM Partner on Security, CDE Access & QA Standards",
        target_buyer: "Architecture & Engineering Principals",
        intent: "BOFU · Lead Gen",
        angle: "Provide an objective vendor scorecard covering NDA controls, Revit/ACC sync, and revision SLAs.",
      },
    ],
  },
  {
    id: "digital-twins-carbon-handover",
    title: "Operational Digital Twins, COBie Handover & Embodied Carbon BIM",
    category: "Lifecycle & Sustainability",
    momentum: "High Growth",
    why_trending:
      "Asset owners and ESG-driven developers now demand structured COBie/asset data at handover plus early-stage 5D material quantities to track embodied carbon across building lifecycles.",
    competitor_gap:
      "Most blogs stop at construction completion—few explain how to structure Revit parameters during design/as-built stages so FM and carbon tools can actually consume them.",
    matching_clusters: ["Digital Twins, 4D/5D BIM & Facility Management", "Standards, Compliance & Sustainability"],
    article_ideas: [
      {
        title: "Making LOD 500 Models Actually Usable for Facility Management: COBie & Asset Tagging Rules",
        target_buyer: "Building Owners, Campus Planners & FM Teams",
        intent: "BOFU · Lead Gen",
        angle: "Focus on maintainable parameters, equipment cut-sheet linking, and BMS alignment.",
      },
      {
        title: "BIM for Embodied Carbon & Net-Zero Retrofits: Turning Accurate QTOs into Lifecycle Decisions",
        target_buyer: "Sustainability Consultants & Design Leads",
        intent: "MOFU · Authority",
        angle: "Show how clean material takeoff classification feeds LCA tools without manual spreadsheet rework.",
      },
      {
        title: "Pre-Bid Clash & Sequencing Audits: How General Contractors De-Risk Lump-Sum Tenders",
        target_buyer: "General Contractors & Owners' Reps",
        intent: "BOFU · Lead Gen",
        angle: "Highlight measurable ROI of pre-bid constructability checks and RFI avoidance before award.",
      },
    ],
  },
];

export interface EnrichedIndustryTrend extends IndustryTrend {
  competitor_post_count: number;
  competitors_covering: string[];
  related_articles: Article[];
}

export function buildIndustryTrends(articles: Article[]): EnrichedIndustryTrend[] {
  return GLOBAL_AEC_INDUSTRY_TRENDS.map((trend) => {
    const related = articles
      .filter((a) => trend.matching_clusters.includes(a.topic_cluster))
      .sort((a, b) => (b.published_at || "").localeCompare(a.published_at || ""));
    const competitors = Array.from(new Set(related.map((a) => a.competitor_name))).sort();
    return {
      ...trend,
      article_ideas: trend.article_ideas.map((idea) => ({
        ...idea,
        uniqueness: checkTitleUniqueness(idea.title, articles),
      })),
      competitor_post_count: related.length,
      competitors_covering: competitors,
      related_articles: related.slice(0, 5),
    };
  });
}
