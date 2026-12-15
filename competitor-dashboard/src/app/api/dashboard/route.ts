import { NextResponse } from "next/server";
import { getStorageMode, readStore } from "@/lib/storage";
import { buildTopicSuggestions } from "@/lib/topics";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const store = await readStore();
    const suggestions = buildTopicSuggestions(
      store.articles,
      store.target_company,
      store.topic_workflow,
    );
    return NextResponse.json({
      store,
      suggestions,
      storageMode: getStorageMode(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load dashboard store" },
      { status: 500 },
    );
  }
}
