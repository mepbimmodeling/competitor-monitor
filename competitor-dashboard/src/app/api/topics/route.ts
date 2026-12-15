import { NextRequest, NextResponse } from "next/server";
import { readStore, writeStore } from "@/lib/storage";
import { buildTopicSuggestions } from "@/lib/topics";
import type { TopicStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      cluster?: string;
      status?: TopicStatus;
      notes?: string;
    };
    if (!body.cluster || !body.status) {
      return NextResponse.json({ error: "cluster and status are required" }, { status: 400 });
    }
    const store = await readStore();
    store.topic_workflow[body.cluster] = {
      cluster: body.cluster,
      status: body.status,
      notes: body.notes,
      updated_at: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
    };
    const persistence = await writeStore(store, `chore(monitor): mark topic '${body.cluster}' as ${body.status}`);
    const suggestions = buildTopicSuggestions(
      store.articles,
      store.target_company,
      store.topic_workflow,
    );
    return NextResponse.json({ store, suggestions, persistence });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update topic status" },
      { status: 500 },
    );
  }
}
