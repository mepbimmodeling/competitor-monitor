#!/usr/bin/env python3
"""Competitor Blog & Content Topic Monitor for BIM & CAD teams.

Tracks competitor blogs via RSS/Atom feeds, XML sitemaps, and blog index pages,
persists seen articles in SQLite to detect newly published posts, clusters
trending AEC/BIM/CAD themes, and generates actionable new topic suggestions in
Markdown and HTML formats.
"""

from __future__ import annotations

import argparse
import dataclasses
import datetime as dt
import email.utils
import gzip
import html
import json
import re
import sqlite3
import ssl
import sys
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from collections import defaultdict
from pathlib import Path
from typing import Any

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_CONFIG_PATH = BASE_DIR / "competitors.json"
DEFAULT_DB_PATH = BASE_DIR / "state.db"
DEFAULT_REPORTS_DIR = BASE_DIR / "reports"

HTTP_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
    "Accept-Encoding": "gzip",
}

SSL_CTX = ssl.create_default_context()


@dataclasses.dataclass
class TopicCluster:
    name: str
    keywords: tuple[str, ...]
    uk_angle: str
    target_audience: str
    suggested_formats: tuple[str, ...]


TOPIC_CLUSTERS: tuple[TopicCluster, ...] = (
    TopicCluster(
        name="Scan to BIM & Point Cloud",
        keywords=(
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
        ),
        uk_angle=(
            "Skip generic intros—focus on point cloud density vs. modeling tolerance (mm/inch), "
            "LoA/LOD pricing trade-offs, and QA for active brownfield retrofits globally."
        ),
        target_audience="Laser Scanning Surveyors, Renovation Architects, Facility Owners",
        suggested_formats=(
            "LoA vs. LOD Accuracy Matrix: Preventing Over-Modeling Costs",
            "E57/RCP Point Cloud Handoff Standards: Fixing Coordinate Drift",
        ),
    ),
    TopicCluster(
        name="MEP Coordination & Clash Detection",
        keywords=(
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
        ),
        uk_angle=(
            "Target field pain points: false-positive clash filtering, sloped gravity piping vs. "
            "structural steel, hanger/maintenance clearance rules, and reducing MEP RFIs."
        ),
        target_audience="MEP Consultants, Design-Build Subcontractors, VDC Coordinators",
        suggested_formats=(
            "Zero-Noise Clash Detection: Filtering False Positives in Navisworks",
            "Plant Room, Riser & Sloped-Pipe Coordination Playbook",
        ),
    ),
    TopicCluster(
        name="AI, Automation & Dynamo in BIM",
        keywords=(
            "artificial intelligence",
            "ai",
            "automation",
            "generative",
            "dynamo",
            "script",
            "machine learning",
            "copilot",
            "parametric",
        ),
        uk_angle=(
            "Show practical human-in-the-loop Dynamo/Revit automation workflows that save drafting "
            "hours without compromising ISO 19650 QA."
        ),
        target_audience="BIM Managers, Architectural Technologists, Design Leads",
        suggested_formats=(
            "Practical Automation Workflows (Where AI Helps vs. Where Human QA Wins)",
            "Top Dynamo Scripts for Revit QA & Sheet Setup",
        ),
    ),
    TopicCluster(
        name="Data Centers, Healthcare & Mission-Critical BIM",
        keywords=(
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
        ),
        uk_angle=(
            "Speak directly to schedule-driven hyperscale and cleanroom delivery: liquid cooling / "
            "busway routing, white-space rack coordination, and modular MEP skids."
        ),
        target_audience="Hyperscale Developers, Mission-Critical MEP Engineers, EPC Contractors",
        suggested_formats=(
            "Liquid Cooling, High-Density Power & Busway Coordination for AI Facilities",
            "Chiller Plant & MEP Skid Tie-In Modeling for Live Facility Upgrades",
        ),
    ),
    TopicCluster(
        name="Structural BIM, Steel Detailing & Fabrication",
        keywords=(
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
        ),
        uk_angle=(
            "Bridge the design-to-fabrication gap: BIMForum LOD 350 vs. LOD 400 connection rules, "
            "Revit-to-Tekla IFC round-tripping, and rebar congestion clash checks."
        ),
        target_audience="Structural Engineers, Steel Detailers, Precast & LGS Manufacturers",
        suggested_formats=(
            "Connection Detailing, Embed Plates & Rebar Congestion Audits",
            "Revit-to-Tekla Interoperability Playbook: Preventing Data Loss",
        ),
    ),
    TopicCluster(
        name="Digital Twins, 4D/5D BIM & Facility Management",
        keywords=(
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
        ),
        uk_angle=(
            "Demystify asset handover globally: separating buzzwords from clean COBie / IFC "
            "asset schemas, BMS tagging, and maintainable LOD 500 models."
        ),
        target_audience="Asset Owners, FM Directors, Program Managers",
        suggested_formats=(
            "Clean COBie & Asset Data Handover Guide",
            "From As-Built LOD 500 Model to Operational Digital Twin",
        ),
    ),
    TopicCluster(
        name="CAD to BIM, Construction Docs & Outsourcing",
        keywords=(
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
        ),
        uk_angle=(
            "Focus on buyer risk reduction: NDA/IP security, CDE naming conventions, low-poly "
            "parametric Revit families (zero file bloat), and dedicated pod QA benchmarks."
        ),
        target_audience="Architecture Principals, Engineering Partners, Fit-Out Contractors",
        suggested_formats=(
            "Manufacturer Content QA Specs: Geometry Budgets & OmniClass Tagging",
            "Scaling Multi-Discipline CD Production Pods Without Model Bloat",
        ),
    ),
    TopicCluster(
        name="Standards, Compliance & Sustainability",
        keywords=(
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
        ),
        uk_angle=(
            "Make international standards actionable: practical ISO 19650 BEP templates, OpenBIM "
            "IFC 4.3 workflows, DfMA tolerance rules, and BIM-driven embodied carbon checks."
        ),
        target_audience="BIM Leads, Sustainability Engineers, Public & Private Tender Teams",
        suggested_formats=(
            "MIDP, TIDP & CDE Container Rules for Multi-Vendor Model Federation",
            "Coordinated QTOs for Early-Stage Embodied Carbon & DfMA",
        ),
    ),
)


@dataclasses.dataclass
class Article:
    competitor_id: str
    competitor_name: str
    url: str
    title: str
    published_at: str  # ISO-8601 date/datetime string (UTC) or ""
    source_type: str   # rss | atom | sitemap | blog_html
    categories: list[str]
    summary: str
    topic_cluster: str
    is_new: bool = False


def fetch_url(url: str, timeout: int = 15) -> tuple[str, str]:
    """Fetch URL content and return (final_url, decoded_text)."""
    req = urllib.request.Request(url, headers=HTTP_HEADERS)
    with urllib.request.urlopen(req, timeout=timeout, context=SSL_CTX) as resp:
        raw = resp.read()
        encoding = (resp.headers.get("Content-Encoding") or "").lower()
        if "gzip" in encoding or raw[:2] == b"\x1f\x8b":
            try:
                raw = gzip.decompress(raw)
            except OSError:
                pass
        charset = resp.headers.get_content_charset() or "utf-8"
        text = raw.decode(charset, errors="replace")
        return resp.geturl(), text


def strip_html(text: str, max_len: int = 380) -> str:
    """Remove HTML tags and collapse whitespace."""
    if not text:
        return ""
    cleaned = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", text, flags=re.I | re.S)
    cleaned = re.sub(r"<[^>]+>", " ", cleaned)
    cleaned = html.unescape(cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    if len(cleaned) > max_len:
        cleaned = cleaned[: max_len - 1].rsplit(" ", 1)[0] + "…"
    return cleaned


def normalize_date(raw_date: str | None) -> str:
    """Parse RFC-2822 or ISO-8601 date strings into UTC ISO-8601 YYYY-MM-DDTHH:MM:SSZ."""
    if not raw_date:
        return ""
    raw = raw_date.strip()
    # Try RFC 2822 (RSS pubDate)
    try:
        parsed = email.utils.parsedate_to_datetime(raw)
        if parsed is not None:
            if parsed.tzinfo is None:
                parsed = parsed.replace(tzinfo=dt.timezone.utc)
            return parsed.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    except (TypeError, ValueError):
        pass

    # Try ISO 8601 variants
    iso_candidate = raw.replace("Z", "+00:00")
    try:
        parsed = dt.datetime.fromisoformat(iso_candidate)
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=dt.timezone.utc)
        return parsed.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    except ValueError:
        pass

    m = re.search(r"(\d{4}-\d{2}-\d{2})", raw)
    if m:
        return f"{m.group(1)}T00:00:00Z"
    return ""


def parse_date_obj(iso_str: str) -> dt.datetime | None:
    if not iso_str:
        return None
    try:
        return dt.datetime.fromisoformat(iso_str.replace("Z", "+00:00"))
    except ValueError:
        return None


def classify_topic(title: str, summary: str, categories: list[str]) -> str:
    """Assign the best matching AEC/BIM/CAD topic cluster using word-boundary scoring."""
    title_l = title.lower()
    body_l = " ".join([summary, " ".join(categories)]).lower()
    best_name = "General BIM & AEC Insights"
    best_score = 0
    for cluster in TOPIC_CLUSTERS:
        score = 0
        for kw in cluster.keywords:
            pat = r"\b" + re.escape(kw.strip()) + r"\b"
            if re.search(pat, title_l):
                score += 3
            elif re.search(pat, body_l):
                score += 1
        if score > best_score:
            best_score = score
            best_name = cluster.name
    return best_name


def parse_feed(xml_text: str, comp: dict[str, Any], limit: int) -> list[Article]:
    """Parse RSS 2.0 or Atom feed XML into Article objects."""
    # Strip invalid control characters sometimes emitted by CMS plugins
    xml_clean = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", xml_text)
    root = ET.fromstring(xml_clean)
    tag_lower = root.tag.lower()
    articles: list[Article] = []

    if tag_lower.endswith("rss") or root.find("channel") is not None:
        channel = root.find("channel")
        items = channel.findall("item") if channel is not None else root.findall(".//item")
        for item in items[:limit]:
            title = html.unescape((item.findtext("title") or "").strip())
            link = (item.findtext("link") or "").strip()
            pub_raw = item.findtext("pubDate") or item.findtext("{http://purl.org/dc/elements/1.1/}date")
            published_at = normalize_date(pub_raw)
            cats = [
                html.unescape((c.text or "").strip())
                for c in item.findall("category")
                if (c.text or "").strip()
            ]
            desc = (
                item.findtext("description")
                or item.findtext("{http://purl.org/rss/1.0/modules/content/}encoded")
                or ""
            )
            summary = strip_html(desc)
            if link and title:
                articles.append(
                    Article(
                        competitor_id=comp["id"],
                        competitor_name=comp["name"],
                        url=link.split("#")[0],
                        title=title,
                        published_at=published_at,
                        source_type="rss",
                        categories=cats,
                        summary=summary,
                        topic_cluster=classify_topic(title, summary, cats),
                    )
                )
    elif tag_lower.endswith("feed"):
        ns = {"atom": "http://www.w3.org/2005/Atom"}
        entries = root.findall("atom:entry", ns) or root.findall("entry")
        for entry in entries[:limit]:
            title = html.unescape(
                (entry.findtext("atom:title", namespaces=ns) or entry.findtext("title") or "").strip()
            )
            link = ""
            for link_el in entry.findall("atom:link", ns) or entry.findall("link"):
                rel = link_el.attrib.get("rel", "alternate")
                if rel == "alternate" and link_el.attrib.get("href"):
                    link = link_el.attrib["href"].strip()
                    break
            pub_raw = (
                entry.findtext("atom:published", namespaces=ns)
                or entry.findtext("atom:updated", namespaces=ns)
                or entry.findtext("published")
                or entry.findtext("updated")
            )
            published_at = normalize_date(pub_raw)
            cats = [
                c.attrib.get("term", "").strip()
                for c in (entry.findall("atom:category", ns) or entry.findall("category"))
                if c.attrib.get("term")
            ]
            desc = (
                entry.findtext("atom:summary", namespaces=ns)
                or entry.findtext("atom:content", namespaces=ns)
                or entry.findtext("summary")
                or entry.findtext("content")
                or ""
            )
            summary = strip_html(desc)
            if link and title:
                articles.append(
                    Article(
                        competitor_id=comp["id"],
                        competitor_name=comp["name"],
                        url=link.split("#")[0],
                        title=title,
                        published_at=published_at,
                        source_type="atom",
                        categories=cats,
                        summary=summary,
                        topic_cluster=classify_topic(title, summary, cats),
                    )
                )
    return articles


def extract_page_metadata(html_text: str) -> tuple[str, str, str]:
    """Extract (title, summary, published_at) from an article HTML page."""
    # Title preference: og:title -> h1 -> <title>
    og_title = re.search(
        r'<meta[^>]+property=["\']og:title["\'][^>]+content=["\'](.*?)["\']',
        html_text,
        re.I | re.S,
    )
    if not og_title:
        og_title = re.search(
            r'<meta[^>]+content=["\'](.*?)["\'][^>]+property=["\']og:title["\']',
            html_text,
            re.I | re.S,
        )
    h1_m = re.search(r"<h1[^>]*>(.*?)</h1>", html_text, re.I | re.S)
    title_m = re.search(r"<title[^>]*>(.*?)</title>", html_text, re.I | re.S)

    raw_title = ""
    if og_title:
        raw_title = og_title.group(1)
    elif h1_m:
        raw_title = h1_m.group(1)
    elif title_m:
        raw_title = title_m.group(1)
    title = strip_html(raw_title, max_len=200)

    # Description
    desc_m = re.search(
        r'<meta[^>]+name=["\']description["\'][^>]+content=["\'](.*?)["\']',
        html_text,
        re.I | re.S,
    )
    if not desc_m:
        desc_m = re.search(
            r'<meta[^>]+property=["\']og:description["\'][^>]+content=["\'](.*?)["\']',
            html_text,
            re.I | re.S,
        )
    summary = strip_html(desc_m.group(1), max_len=360) if desc_m else ""

    # Published date (article:published_time or JSON-LD datePublished)
    pub_raw = ""
    for pat in (
        r'<meta[^>]+property=["\']article:published_time["\'][^>]+content=["\'](.*?)["\']',
        r'"datePublished"\s*:\s*"([^"]+)"',
        r'"dateModified"\s*:\s*"([^"]+)"',
        r'<time[^>]+datetime=["\']([^"\']+)["\']',
    ):
        m = re.search(pat, html_text, re.I)
        if m:
            pub_raw = m.group(1)
            break
    published_at = normalize_date(pub_raw)
    return title, summary, published_at


def collect_blog_urls_from_sitemap(
    sitemap_url: str,
    article_url_contains: str,
    max_sitemaps: int = 5,
) -> list[tuple[str, str]]:
    """Return [(url, lastmod)] from a sitemap or sitemap_index."""
    _, xml_text = fetch_url(sitemap_url)
    xml_clean = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", xml_text)
    root = ET.fromstring(xml_clean)
    ns_strip = lambda tag: tag.split("}", 1)[-1].lower()

    results: list[tuple[str, str]] = []
    root_name = ns_strip(root.tag)
    if root_name == "sitemapindex":
        child_urls: list[str] = []
        for sm in root:
            loc = ""
            for child in sm:
                if ns_strip(child.tag) == "loc" and child.text:
                    loc = child.text.strip()
            if loc:
                child_urls.append(loc)
        # Prioritize post/blog sitemaps first
        child_urls.sort(key=lambda u: (0 if ("post" in u.lower() or "blog" in u.lower()) else 1, u))
        for cu in child_urls[:max_sitemaps]:
            try:
                results.extend(collect_blog_urls_from_sitemap(cu, article_url_contains, max_sitemaps=1))
            except Exception:
                continue
        return results

    if root_name == "urlset":
        for url_el in root:
            loc = ""
            lastmod = ""
            for child in url_el:
                cname = ns_strip(child.tag)
                if cname == "loc" and child.text:
                    loc = child.text.strip()
                elif cname == "lastmod" and child.text:
                    lastmod = child.text.strip()
            if not loc:
                continue
            loc_lower = loc.lower().rstrip("/")
            if article_url_contains:
                marker = article_url_contains.lower().rstrip("/")
                if marker not in loc_lower or loc_lower.endswith(marker):
                    continue
            results.append((loc, normalize_date(lastmod)))
    return results


def fetch_via_blog_and_sitemap(comp: dict[str, Any], limit: int) -> list[Article]:
    """Fallback collector for competitors without RSS feeds."""
    site_url = comp["site_url"].rstrip("/")
    blog_url = comp.get("blog_url") or (site_url + "/blog/")
    marker = comp.get("article_url_contains") or "/blog/"

    candidates: dict[str, str] = {}  # url -> lastmod

    # 1) Pull candidate article URLs from the live blog index page first (ordered newest-first)
    ordered_blog_links: list[str] = []
    try:
        _, blog_html = fetch_url(blog_url)
        hrefs = re.findall(r'href=["\']([^"\']+)["\']', blog_html, flags=re.I)
        for href in hrefs:
            abs_url = urllib.parse.urljoin(blog_url, href).split("#")[0].split("?")[0]
            if not abs_url.startswith("http"):
                continue
            if urllib.parse.urlparse(abs_url).netloc != urllib.parse.urlparse(site_url).netloc:
                continue
            norm = abs_url.rstrip("/")
            if marker.rstrip("/") in norm.lower() and not norm.lower().endswith(marker.rstrip("/")):
                # Skip asset files / pagination
                if re.search(r"\.(jpg|jpeg|png|webp|svg|css|js|pdf)$|/page/\d+$", norm, re.I):
                    continue
                if abs_url not in ordered_blog_links:
                    ordered_blog_links.append(abs_url)
                    candidates.setdefault(abs_url, "")
    except Exception:
        pass

    # 2) Enrich / supplement with sitemap lastmod dates
    sitemap_url = comp.get("sitemap_url")
    if sitemap_url:
        try:
            sm_entries = collect_blog_urls_from_sitemap(sitemap_url, marker)
            for url, lastmod in sm_entries:
                if url not in candidates or (lastmod and not candidates[url]):
                    candidates[url] = lastmod
        except Exception:
            pass

    # Prioritize URLs seen at the top of /blog/, then newest lastmod
    priority_urls: list[str] = list(ordered_blog_links[:limit])
    remaining = sorted(
        [(u, lm) for u, lm in candidates.items() if u not in priority_urls],
        key=lambda x: x[1] or "",
        reverse=True,
    )
    for u, _ in remaining:
        if len(priority_urls) >= limit:
            break
        priority_urls.append(u)

    articles: list[Article] = []
    for art_url in priority_urls[:limit]:
        try:
            _, art_html = fetch_url(art_url, timeout=12)
            title, summary, pub_at = extract_page_metadata(art_html)
            if not pub_at:
                pub_at = candidates.get(art_url, "")
            if not title:
                slug = urllib.parse.urlparse(art_url).path.rstrip("/").split("/")[-1]
                title = slug.replace("-", " ").title()
            articles.append(
                Article(
                    competitor_id=comp["id"],
                    competitor_name=comp["name"],
                    url=art_url,
                    title=title,
                    published_at=pub_at,
                    source_type="sitemap+blog",
                    categories=[],
                    summary=summary,
                    topic_cluster=classify_topic(title, summary, []),
                )
            )
        except Exception:
            continue
    return articles


def discover_linkedin_url(site_url: str) -> str | None:
    """Check competitor homepage for an official LinkedIn company/profile URL."""
    try:
        _, page_html = fetch_url(site_url, timeout=10)
        matches = re.findall(
            r'https?://(?:[a-z]+\.)?linkedin\.com/(?:company|in|showcase)/[A-Za-z0-9\-_%]+/?',
            page_html,
            flags=re.I,
        )
        if matches:
            return matches[0].rstrip("/") + "/"
    except Exception:
        pass
    return None


def init_db(db_path: Path) -> sqlite3.Connection:
    conn = sqlite3.connect(db_path)
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS articles (
            url TEXT PRIMARY KEY,
            competitor_id TEXT NOT NULL,
            competitor_name TEXT NOT NULL,
            title TEXT NOT NULL,
            published_at TEXT,
            discovered_at TEXT NOT NULL,
            source_type TEXT NOT NULL,
            categories TEXT,
            summary TEXT,
            topic_cluster TEXT
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS runs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            run_at TEXT NOT NULL,
            total_fetched INTEGER NOT NULL,
            new_articles INTEGER NOT NULL
        )
        """
    )
    conn.commit()
    return conn


def save_articles(conn: sqlite3.Connection, articles: list[Article], run_at: str) -> tuple[int, list[Article]]:
    """Persist fetched articles; mark newly seen URLs with is_new=True."""
    new_count = 0
    for art in articles:
        row = conn.execute("SELECT url FROM articles WHERE url = ?", (art.url,)).fetchone()
        if row is None:
            art.is_new = True
            new_count += 1
            conn.execute(
                """
                INSERT INTO articles (
                    url, competitor_id, competitor_name, title, published_at,
                    discovered_at, source_type, categories, summary, topic_cluster
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    art.url,
                    art.competitor_id,
                    art.competitor_name,
                    art.title,
                    art.published_at,
                    run_at,
                    art.source_type,
                    json.dumps(art.categories, ensure_ascii=False),
                    art.summary,
                    art.topic_cluster,
                ),
            )
        else:
            # Update metadata if missing earlier
            conn.execute(
                """
                UPDATE articles
                SET title = ?, published_at = COALESCE(NULLIF(?, ''), published_at),
                    summary = COALESCE(NULLIF(?, ''), summary),
                    topic_cluster = ?
                WHERE url = ?
                """,
                (art.title, art.published_at, art.summary, art.topic_cluster, art.url),
            )
    conn.execute(
        "INSERT INTO runs (run_at, total_fetched, new_articles) VALUES (?, ?, ?)",
        (run_at, len(articles), new_count),
    )
    conn.commit()
    return new_count, articles


def generate_topic_suggestions(
    articles: list[Article],
    target_company: dict[str, Any],
    days_window: int,
) -> list[dict[str, Any]]:
    """Build prioritized topic suggestions from recent/trending competitor articles."""
    now = dt.datetime.now(dt.timezone.utc)
    cutoff = now - dt.timedelta(days=days_window)

    recent_articles: list[Article] = []
    for art in articles:
        pdt = parse_date_obj(art.published_at)
        if pdt is None or pdt >= cutoff:
            recent_articles.append(art)

    if not recent_articles:
        recent_articles = articles[:]

    by_cluster: dict[str, list[Article]] = defaultdict(list)
    for art in recent_articles:
        by_cluster[art.topic_cluster].append(art)

    cluster_meta = {c.name: c for c in TOPIC_CLUSTERS}
    suggestions: list[dict[str, Any]] = []

    # Rank clusters by: number of distinct competitors active + new articles + total articles
    ranked = sorted(
        by_cluster.items(),
        key=lambda kv: (
            len({a.competitor_id for a in kv[1]}),
            sum(1 for a in kv[1] if a.is_new),
            len(kv[1]),
        ),
        reverse=True,
    )

    brand_name = target_company.get("name", "Your Brand")
    for cluster_name, items in ranked:
        items_sorted = sorted(items, key=lambda a: a.published_at or "", reverse=True)
        competitors_active = sorted({a.competitor_name for a in items_sorted})
        meta = cluster_meta.get(cluster_name)

        # Craft concrete title suggestions grounded in competitor signals
        top_titles = [a.title for a in items_sorted[:3]]
        if meta:
            suggested_titles = [
                f"{meta.suggested_formats[0]}",
                f"{meta.suggested_formats[1]}",
            ]
            uk_angle = meta.uk_angle
            audience = meta.target_audience
        else:
            suggested_titles = [
                f"Practical Buyer's Guide: {top_titles[0].split(':')[0]} (Scope, Tolerances & ROI)"
            ]
            uk_angle = (
                "Move past high-level definitions—publish real deliverable tables, ISO 19650 / BIMForum LOD specs, and RFI savings."
            )
            audience = "Architects, Contractors & VDC Managers"

        # Add a reactive counter-article idea directly inspired by the freshest competitor post
        newest = items_sorted[0]
        reactive_idea = (
            f"Fresh Counter-Angle to '{newest.title[:70]}': Add exact project tolerances, "
            f"deliverable checklists, and turnaround benchmarks."
        )

        suggestions.append(
            {
                "cluster": cluster_name,
                "competitor_count": len(competitors_active),
                "article_count": len(items_sorted),
                "new_count": sum(1 for a in items_sorted if a.is_new),
                "competitors_active": competitors_active,
                "suggested_titles": suggested_titles,
                "reactive_idea": reactive_idea,
                "uk_angle": uk_angle,
                "target_audience": audience,
                "source_articles": items_sorted[:5],
            }
        )

    return suggestions


def format_date_short(iso_str: str) -> str:
    return iso_str[:10] if iso_str else "Unknown date"


def render_markdown_report(
    run_at: str,
    config: dict[str, Any],
    results: list[Article],
    errors: list[tuple[str, str]],
    suggestions: list[dict[str, Any]],
    new_count: int,
    is_first_run: bool,
) -> str:
    target = config.get("target_company", {})
    lines: list[str] = []
    lines.append(f"# Competitor Blog & Topic Intelligence Report — {target.get('name', 'Target')}")
    lines.append("")
    lines.append(f"- **Generated (UTC):** {run_at}")
    lines.append(f"- **Competitors Monitored:** {len(config.get('competitors', []))}")
    lines.append(f"- **Articles Scanned This Run:** {len(results)}")
    lines.append(
        f"- **Newly Discovered Articles:** {new_count}"
        + (" *(Initial baseline scan — future runs will isolate only newly published posts)*" if is_first_run else "")
    )
    lines.append("")

    if errors:
        lines.append("## Fetch Warnings")
        for cname, err in errors:
            lines.append(f"- **{cname}**: `{err}`")
        lines.append("")

    # Section 1: Actionable Topic Suggestions
    lines.append("## 1. Recommended New Blog Topics (Prioritized)")
    lines.append("")
    for idx, s in enumerate(suggestions[:8], start=1):
        lines.append(
            f"### {idx}. {s['cluster']} "
            f"({s['competitor_count']} competitor(s), {s['article_count']} recent post(s))"
        )
        lines.append(f"- **Active Competitors:** {', '.join(s['competitors_active'])}")
        lines.append(f"- **Target Audience:** {s['target_audience']}")
        lines.append(f"- **Suggested Blog Titles:**")
        for t in s["suggested_titles"]:
            lines.append(f"  - *{t}*")
        lines.append(f"- **Differentiation Angle ({target.get('name', 'Your Brand')}):** {s['uk_angle']}")
        lines.append(f"- **Quick Win:** {s['reactive_idea']}")
        lines.append("- **Competitor Articles Triggering This:**")
        for art in s["source_articles"]:
            badge = " **[NEW]**" if (art.is_new and not is_first_run) else ""
            lines.append(
                f"  - [{art.title}]({art.url}) — *{art.competitor_name}* ({format_date_short(art.published_at)}){badge}"
            )
        lines.append("")

    # Section 2: Latest Posts Per Competitor + LinkedIn Reference Links
    lines.append("## 2. Competitor Breakdown & LinkedIn Links")
    lines.append("")
    by_comp: dict[str, list[Article]] = defaultdict(list)
    for art in results:
        by_comp[art.competitor_id].append(art)

    for comp in config.get("competitors", []):
        cid = comp["id"]
        comp_arts = sorted(by_comp.get(cid, []), key=lambda a: a.published_at or "", reverse=True)
        li_url = comp.get("linkedin_url") or "Not found on homepage"
        lines.append(f"### {comp['name']}")
        lines.append(f"- **Website:** {comp['site_url']} | **Feed:** {comp.get('feed_url') or 'Sitemap/Blog fallback'}")
        lines.append(f"- **LinkedIn (for manual/search review):** {li_url}")
        if not comp_arts:
            lines.append("- *No articles retrieved in this run.*")
        else:
            for art in comp_arts[:6]:
                badge = " **[NEW]**" if (art.is_new and not is_first_run) else ""
                lines.append(
                    f"- `{format_date_short(art.published_at)}` [{art.title}]({art.url}) "
                    f"*({art.topic_cluster})*{badge}"
                )
        lines.append("")

    lines.append("> **Note on LinkedIn:** LinkedIn does not expose public RSS feeds and restricts unauthenticated scraping. "
                 "Official company LinkedIn URLs are listed above so you (or an interactive web search) can review their LinkedIn articles alongside automated website tracking.")
    lines.append("")
    return "\n".join(lines)


def render_html_report(
    run_at: str,
    config: dict[str, Any],
    results: list[Article],
    suggestions: list[dict[str, Any]],
    new_count: int,
    is_first_run: bool,
) -> str:
    target = config.get("target_company", {})
    brand = html.escape(target.get("name", "Target"))
    esc = html.escape

    suggestion_cards = []
    for idx, s in enumerate(suggestions[:8], start=1):
        titles_html = "".join(f"<li><strong>{esc(t)}</strong></li>" for t in s["suggested_titles"])
        sources_html = "".join(
            f'<li><a href="{esc(a.url)}" target="_blank" rel="noopener">{esc(a.title)}</a> '
            f'<span class="meta">({esc(a.competitor_name)} · {esc(format_date_short(a.published_at))})</span>'
            + (' <span class="badge">NEW</span>' if (a.is_new and not is_first_run) else "")
            + "</li>"
            for a in s["source_articles"]
        )
        suggestion_cards.append(
            f"""
            <article class="card">
              <div class="card-head">
                <span class="pill">#{idx} · {esc(s['cluster'])}</span>
                <span class="meta">{s['competitor_count']} competitors · {s['article_count']} posts</span>
              </div>
              <p class="meta"><strong>Audience:</strong> {esc(s['target_audience'])}</p>
              <ul>{titles_html}</ul>
              <p><strong>{brand} Angle:</strong> {esc(s['uk_angle'])}</p>
              <p class="quickwin"><strong>Quick Win:</strong> {esc(s['reactive_idea'])}</p>
              <details>
                <summary>Competitor trigger articles ({len(s['source_articles'])})</summary>
                <ul>{sources_html}</ul>
              </details>
            </article>
            """
        )

    rows_html = []
    for art in sorted(results, key=lambda a: a.published_at or "", reverse=True):
        badge = '<span class="badge">NEW</span> ' if (art.is_new and not is_first_run) else ""
        rows_html.append(
            f"""
            <tr>
              <td>{esc(format_date_short(art.published_at))}</td>
              <td>{esc(art.competitor_name)}</td>
              <td>{badge}<a href="{esc(art.url)}" target="_blank" rel="noopener">{esc(art.title)}</a></td>
              <td><span class="pill">{esc(art.topic_cluster)}</span></td>
            </tr>
            """
        )

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Competitor Topic Intelligence — {brand}</title>
  <style>
    :root {{ --bg: #0f172a; --card: #1e293b; --text: #e2e8f0; --muted: #94a3b8; --accent: #38bdf8; --border: #334155; }}
    body {{ font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; background: var(--bg); color: var(--text); margin: 0; padding: 24px; line-height: 1.5; }}
    .wrap {{ max-width: 1120px; margin: 0 auto; }}
    h1, h2 {{ margin-top: 0; }}
    .stats {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin-bottom: 24px; }}
    .stat, .card {{ background: var(--card); border: 1px solid var(--border); border-radius: 10px; padding: 16px; }}
    .stat strong {{ display: block; font-size: 1.5rem; color: var(--accent); }}
    .grid {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 16px; margin-bottom: 32px; }}
    .card-head {{ display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; flex-wrap: wrap; }}
    .pill {{ background: rgba(56, 189, 248, 0.15); color: var(--accent); padding: 2px 8px; border-radius: 999px; font-size: 0.8rem; font-weight: 600; }}
    .badge {{ background: #22c55e; color: #052e16; padding: 1px 6px; border-radius: 4px; font-size: 0.72rem; font-weight: 700; }}
    .meta {{ color: var(--muted); font-size: 0.85rem; }}
    .quickwin {{ background: rgba(15, 23, 42, 0.6); padding: 8px 10px; border-left: 3px solid var(--accent); border-radius: 4px; font-size: 0.9rem; }}
    a {{ color: var(--accent); text-decoration: none; }}
    a:hover {{ text-decoration: underline; }}
    table {{ width: 100%; border-collapse: collapse; background: var(--card); border-radius: 10px; overflow: hidden; }}
    th, td {{ padding: 10px 12px; border-bottom: 1px solid var(--border); text-align: left; font-size: 0.9rem; vertical-align: top; }}
    th {{ background: #0b1220; color: var(--muted); font-weight: 600; }}
    input[type="search"] {{ width: 100%; max-width: 420px; padding: 9px 12px; margin-bottom: 12px; border-radius: 8px; border: 1px solid var(--border); background: var(--card); color: var(--text); }}
  </style>
</head>
<body>
  <div class="wrap">
    <h1>Competitor Blog &amp; Topic Intelligence — {brand}</h1>
    <p class="meta">Generated: {esc(run_at)}</p>
    <div class="stats">
      <div class="stat"><span>Competitors</span><strong>{len(config.get('competitors', []))}</strong></div>
      <div class="stat"><span>Articles Scanned</span><strong>{len(results)}</strong></div>
      <div class="stat"><span>New This Run</span><strong>{new_count}</strong></div>
      <div class="stat"><span>Topic Clusters</span><strong>{len(suggestions)}</strong></div>
    </div>

    <h2>Recommended Blog Topics</h2>
    <div class="grid">{"".join(suggestion_cards)}</div>

    <h2>Recent Competitor Articles</h2>
    <input type="search" id="filter" placeholder="Filter by title, competitor, or cluster..." oninput="filterRows(this.value)" />
    <table id="articles">
      <thead><tr><th>Date</th><th>Competitor</th><th>Article</th><th>Topic Cluster</th></tr></thead>
      <tbody>{"".join(rows_html)}</tbody>
    </table>
  </div>
  <script>
    function filterRows(q) {{
      q = q.toLowerCase();
      for (const tr of document.querySelectorAll('#articles tbody tr')) {{
        tr.style.display = tr.textContent.toLowerCase().includes(q) ? '' : 'none';
      }}
    }}
  </script>
</body>
</html>"""


def add_competitor(config_path: Path, site_url: str, name: str | None) -> None:
    """Auto-probe RSS/sitemap/blog endpoints and add a new competitor to competitors.json."""
    config = json.loads(config_path.read_text(encoding="utf-8"))
    norm_site = site_url.rstrip("/") + "/"
    parsed = urllib.parse.urlparse(norm_site)
    slug = re.sub(r"[^a-z0-9]+", "_", parsed.netloc.replace("www.", "").lower()).strip("_")
    comp_name = name or parsed.netloc.replace("www.", "")

    feed_url = None
    for candidate in (norm_site + "feed/", norm_site + "blogs/feed/", norm_site + "blog/feed/", norm_site + "rss.xml"):
        try:
            _, body = fetch_url(candidate, timeout=8)
            if "<rss" in body[:500].lower() or "<feed" in body[:500].lower():
                feed_url = candidate
                break
        except Exception:
            continue

    sitemap_url = None
    for candidate in (norm_site + "sitemap_index.xml", norm_site + "sitemap.xml"):
        try:
            _, body = fetch_url(candidate, timeout=8)
            if "<sitemapindex" in body[:500].lower() or "<urlset" in body[:500].lower():
                sitemap_url = candidate
                break
        except Exception:
            continue

    blog_url = norm_site + "blog/"
    for candidate in (norm_site + "blog/", norm_site + "blogs/", norm_site + "insights/"):
        try:
            fetch_url(candidate, timeout=8)
            blog_url = candidate
            break
        except Exception:
            continue

    linkedin_url = discover_linkedin_url(norm_site)
    entry = {
        "id": slug,
        "name": comp_name,
        "site_url": norm_site,
        "feed_url": feed_url,
        "sitemap_url": sitemap_url,
        "blog_url": blog_url,
        "linkedin_url": linkedin_url,
    }
    existing_ids = {c["id"] for c in config["competitors"]}
    if slug in existing_ids:
        print(f"Competitor '{slug}' already exists in {config_path}")
        return
    config["competitors"].append(entry)
    config_path.write_text(json.dumps(config, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Added {comp_name} -> feed={feed_url}, sitemap={sitemap_url}, linkedin={linkedin_url}")


def run_monitor(config_path: Path, db_path: Path, reports_dir: Path, limit: int, days: int, discover_li: bool) -> None:
    config = json.loads(config_path.read_text(encoding="utf-8"))
    conn = init_db(db_path)
    prior_runs = conn.execute("SELECT COUNT(*) FROM runs").fetchone()[0]
    is_first_run = prior_runs == 0

    all_articles: list[Article] = []
    errors: list[tuple[str, str]] = []
    config_updated = False

    for comp in config.get("competitors", []):
        cname = comp["name"]
        print(f"Scanning {cname}...", flush=True)
        if discover_li and not comp.get("linkedin_url"):
            li = discover_linkedin_url(comp["site_url"])
            if li:
                comp["linkedin_url"] = li
                config_updated = True

        fetched: list[Article] = []
        feed_url = comp.get("feed_url")
        if feed_url:
            try:
                _, xml_text = fetch_url(feed_url)
                fetched = parse_feed(xml_text, comp, limit=limit)
            except Exception as exc:
                errors.append((cname, f"Feed error ({feed_url}): {exc}"))

        if not fetched:
            try:
                fetched = fetch_via_blog_and_sitemap(comp, limit=limit)
            except Exception as exc:
                errors.append((cname, f"Sitemap/Blog fallback error: {exc}"))

        print(f"  -> {len(fetched)} article(s) fetched", flush=True)
        all_articles.extend(fetched)

    if config_updated:
        config_path.write_text(json.dumps(config, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    run_at = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    new_count, all_articles = save_articles(conn, all_articles, run_at)
    conn.close()

    suggestions = generate_topic_suggestions(all_articles, config.get("target_company", {}), days_window=days)

    reports_dir.mkdir(parents=True, exist_ok=True)
    md_text = render_markdown_report(run_at, config, all_articles, errors, suggestions, new_count, is_first_run)
    html_text = render_html_report(run_at, config, all_articles, suggestions, new_count, is_first_run)

    stamp = dt.datetime.now().strftime("%Y-%m-%d_%H%M")
    latest_md = reports_dir / "latest_report.md"
    latest_html = reports_dir / "latest_report.html"
    dated_md = reports_dir / f"report_{stamp}.md"

    latest_md.write_text(md_text, encoding="utf-8")
    dated_md.write_text(md_text, encoding="utf-8")
    latest_html.write_text(html_text, encoding="utf-8")

    print(f"\nDone! Scanned {len(all_articles)} articles ({new_count} newly discovered).")
    print(f"Markdown report: {latest_md}")
    print(f"HTML report:     {latest_html}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Competitor Blog & Topic Monitor")
    parser.add_argument("--config", type=Path, default=DEFAULT_CONFIG_PATH)
    parser.add_argument("--db", type=Path, default=DEFAULT_DB_PATH)
    parser.add_argument("--reports-dir", type=Path, default=DEFAULT_REPORTS_DIR)
    parser.add_argument("--limit", type=int, default=8, help="Max recent posts per competitor")
    parser.add_argument("--days", type=int, default=120, help="Focus suggestions on articles within N days")
    parser.add_argument("--no-linkedin-discover", action="store_true", help="Skip LinkedIn URL discovery")
    parser.add_argument("--add-competitor", metavar="URL", help="Add a new competitor website URL and exit")
    parser.add_argument("--name", metavar="NAME", help="Display name when using --add-competitor")
    args = parser.parse_args()

    if args.add_competitor:
        add_competitor(args.config, args.add_competitor, args.name)
        return

    run_monitor(
        config_path=args.config,
        db_path=args.db,
        reports_dir=args.reports_dir,
        limit=args.limit,
        days=args.days,
        discover_li=not args.no_linkedin_discover,
    )


if __name__ == "__main__":
    main()
