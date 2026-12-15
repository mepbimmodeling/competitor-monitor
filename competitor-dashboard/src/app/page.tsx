import DashboardClient from "@/components/DashboardClient";
import { getStorageMode, readStore } from "@/lib/storage";
import { buildTopicSuggestions } from "@/lib/topics";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const store = await readStore();
  const suggestions = buildTopicSuggestions(
    store.articles,
    store.target_company,
    store.topic_workflow,
  );
  return (
    <DashboardClient
      initialStore={store}
      initialSuggestions={suggestions}
      initialStorageMode={getStorageMode()}
    />
  );
}
