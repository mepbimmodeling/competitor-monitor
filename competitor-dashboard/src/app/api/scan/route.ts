import { NextRequest, NextResponse } from "next/server";
import { executeScan } from "@/lib/scan-runner";
import { readStore } from "@/lib/storage";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      competitorId?: string;
      limit?: number;
    };
    const store = await readStore();
    const result = await executeScan(store, {
      competitorId: body.competitorId,
      limit: body.limit ?? 8,
    });
    return NextResponse.json({
      store: result.store,
      suggestions: result.suggestions,
      totalFetched: result.totalFetched,
      newArticles: result.newArticles,
      errors: result.errors,
      persistence: result.persistence,
      storageMode: result.persistence.mode,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Scan failed" },
      { status: 500 },
    );
  }
}
