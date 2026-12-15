import { NextRequest, NextResponse } from "next/server";
import { probeCompetitorEndpoints } from "@/lib/scanner";
import { readStore, writeStore } from "@/lib/storage";
import { buildTopicSuggestions } from "@/lib/topics";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      siteUrl?: string;
      name?: string;
      linkedinUrl?: string;
    };
    if (!body.siteUrl?.trim()) {
      return NextResponse.json({ error: "Website URL is required" }, { status: 400 });
    }
    const store = await readStore();
    const probed = await probeCompetitorEndpoints(body.siteUrl, body.name);
    if (body.linkedinUrl?.trim()) {
      probed.linkedin_url = body.linkedinUrl.trim();
    }
    if (store.competitors.some((c) => c.id === probed.id)) {
      return NextResponse.json({ error: "Competitor already exists" }, { status: 409 });
    }
    store.competitors.push(probed);
    const persistence = await writeStore(store, `feat(monitor): add competitor ${probed.name}`);
    const suggestions = buildTopicSuggestions(
      store.articles,
      store.target_company,
      store.topic_workflow,
    );
    return NextResponse.json({ store, suggestions, competitor: probed, persistence });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to add competitor" },
      { status: 500 },
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      id?: string;
      enabled?: boolean;
      name?: string;
      linkedin_url?: string | null;
      feed_url?: string | null;
    };
    if (!body.id) {
      return NextResponse.json({ error: "Competitor id is required" }, { status: 400 });
    }
    const store = await readStore();
    const comp = store.competitors.find((c) => c.id === body.id);
    if (!comp) {
      return NextResponse.json({ error: "Competitor not found" }, { status: 404 });
    }
    if (typeof body.enabled === "boolean") comp.enabled = body.enabled;
    if (typeof body.name === "string" && body.name.trim()) comp.name = body.name.trim();
    if (body.linkedin_url !== undefined) comp.linkedin_url = body.linkedin_url;
    if (body.feed_url !== undefined) comp.feed_url = body.feed_url;

    const persistence = await writeStore(store, `chore(monitor): update competitor ${comp.name}`);
    return NextResponse.json({ store, persistence });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update competitor" },
      { status: 500 },
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Competitor id is required" }, { status: 400 });
    }
    const store = await readStore();
    const before = store.competitors.length;
    store.competitors = store.competitors.filter((c) => c.id !== id);
    if (store.competitors.length === before) {
      return NextResponse.json({ error: "Competitor not found" }, { status: 404 });
    }
    store.articles = store.articles.filter((a) => a.competitor_id !== id);
    const persistence = await writeStore(store, `chore(monitor): remove competitor ${id}`);
    const suggestions = buildTopicSuggestions(
      store.articles,
      store.target_company,
      store.topic_workflow,
    );
    return NextResponse.json({ store, suggestions, persistence });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to remove competitor" },
      { status: 500 },
    );
  }
}
