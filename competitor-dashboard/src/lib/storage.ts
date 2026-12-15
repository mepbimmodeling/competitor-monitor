import { promises as fs } from "node:fs";
import path from "node:path";
import type { MonitorStore } from "./types";

const LOCAL_STORE_PATH = path.join(process.cwd(), "data", "store.json");

export type StorageMode = "local" | "github" | "readonly-vercel";

export function getStorageMode(): StorageMode {
  if (process.env.GITHUB_TOKEN && process.env.GITHUB_REPO) {
    return "github";
  }
  if (process.env.VERCEL === "1") {
    return "readonly-vercel";
  }
  return "local";
}

function getGitHubTarget() {
  const token = process.env.GITHUB_TOKEN!;
  const repo = process.env.GITHUB_REPO!; // e.g. "owner/competitor-monitor"
  const branch = process.env.GITHUB_BRANCH || "main";
  const filePath = process.env.GITHUB_STORE_PATH || "competitor-dashboard/data/store.json";
  return { token, repo, branch, filePath };
}

async function readStoreFromGitHub(): Promise<MonitorStore | null> {
  const { token, repo, branch, filePath } = getGitHubTarget();
  const url = `https://api.github.com/repos/${repo}/contents/${filePath}?ref=${encodeURIComponent(branch)}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    cache: "no-store",
  });
  if (!res.ok) return null;
  const payload = (await res.json()) as { content?: string };
  if (!payload.content) return null;
  const decoded = Buffer.from(payload.content, "base64").toString("utf-8");
  return JSON.parse(decoded) as MonitorStore;
}

async function writeStoreToGitHub(store: MonitorStore, commitMessage: string): Promise<void> {
  const { token, repo, branch, filePath } = getGitHubTarget();
  const apiUrl = `https://api.github.com/repos/${repo}/contents/${filePath}`;

  let currentSha: string | undefined;
  const getRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(branch)}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    cache: "no-store",
  });
  if (getRes.ok) {
    const meta = (await getRes.json()) as { sha?: string };
    currentSha = meta.sha;
  }

  const encoded = Buffer.from(JSON.stringify(store, null, 2) + "\n", "utf-8").toString("base64");
  const putRes = await fetch(apiUrl, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    body: JSON.stringify({
      message: commitMessage,
      content: encoded,
      branch,
      ...(currentSha ? { sha: currentSha } : {}),
    }),
  });
  if (!putRes.ok) {
    const errBody = await putRes.text();
    throw new Error(`GitHub commit failed (${putRes.status}): ${errBody.slice(0, 200)}`);
  }
}

export async function readStore(): Promise<MonitorStore> {
  if (getStorageMode() === "github") {
    try {
      const ghStore = await readStoreFromGitHub();
      if (ghStore) return ghStore;
    } catch {
      // Fall back to bundled data/store.json
    }
  }
  const raw = await fs.readFile(LOCAL_STORE_PATH, "utf-8");
  return JSON.parse(raw) as MonitorStore;
}

export async function writeStore(
  store: MonitorStore,
  commitMessage = "chore(monitor): update competitor dashboard store",
): Promise<{ persisted: boolean; mode: StorageMode; warning?: string }> {
  const mode = getStorageMode();
  if (mode === "github") {
    await writeStoreToGitHub(store, commitMessage);
    return { persisted: true, mode };
  }
  if (mode === "readonly-vercel") {
    return {
      persisted: false,
      mode,
      warning:
        "Running on Vercel without GITHUB_TOKEN/GITHUB_REPO env vars; changes are shown in this session only. GitHub Actions daily scan keeps your repo updated automatically.",
    };
  }
  await fs.mkdir(path.dirname(LOCAL_STORE_PATH), { recursive: true });
  await fs.writeFile(LOCAL_STORE_PATH, JSON.stringify(store, null, 2) + "\n", "utf-8");
  return { persisted: true, mode };
}
