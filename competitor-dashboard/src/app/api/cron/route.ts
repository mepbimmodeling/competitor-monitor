import { NextRequest, NextResponse } from "next/server";
import { executeScan } from "@/lib/scan-runner";
import { readStore } from "@/lib/storage";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }
  try {
    const store = await readStore();
    const result = await executeScan(store, { limit: 8 });
    return NextResponse.json({
      ok: true,
      totalFetched: result.totalFetched,
      newArticles: result.newArticles,
      errors: result.errors,
      persistence: result.persistence,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Cron scan failed" },
      { status: 500 },
    );
  }
}
