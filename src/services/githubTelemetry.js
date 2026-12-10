import { useCallback, useEffect, useState } from "react";

export const TELEMETRY_ENDPOINT =
  "https://playground-worker.mhps-null.workers.dev/api/github/telemetry";

const MEMORY_TTL_MS = 60 * 1000;

let sharedCache = {
  data: null,
  fetchedAt: 0,
  error: null,
  needsToken: false,
};

export function formatRelativeTime(isoDate) {
  if (!isoDate) return "";
  const diffMs = Date.now() - new Date(isoDate).getTime();
  if (!Number.isFinite(diffMs)) return "";

  const seconds = Math.max(0, Math.floor(diffMs / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  const years = Math.floor(months / 12);
  return `${years}y ago`;
}

export function formatWibDateTime(isoDate) {
  if (!isoDate) return "";
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d) + " WIB";
}

function buildSampleCalendarDays() {
  const days = [];
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  for (let offset = 364; offset >= 0; offset -= 1) {
    const d = new Date(today.getTime() - offset * 86400 * 1000);
    const iso = d.toISOString().slice(0, 10);
    const seed = (d.getUTCDate() * 7 + d.getUTCMonth() * 13 + offset) % 11;
    const count =
      seed === 0 || seed === 4 || seed === 9
        ? 0
        : seed <= 3
          ? 2
          : seed <= 6
            ? 4
            : seed <= 8
              ? 7
              : 10;
    const level =
      count === 0 ? 0 : count <= 2 ? 1 : count <= 5 ? 2 : count <= 8 ? 3 : 4;
    days.push({
      date: iso,
      count,
      level,
      weekday: d.getUTCDay(),
    });
  }
  return days;
}

export function createSampleTelemetry() {
  const days = buildSampleCalendarDays();
  const total = days.reduce((sum, d) => sum + d.count, 0);
  const now = Date.now();
  const hoursAgo = (h) => new Date(now - h * 3600 * 1000).toISOString();

  return {
    profile: {
      login: "mhps-null",
      name: "Muhammad Haris Putra Sulastianto",
      url: "https://github.com/mhps-null",
      publicRepos: 18,
      followers: 24,
    },
    summary: {
      totalContributions: total,
      publicCommitContributions: Math.round(total * 0.72),
      pullRequests: 14,
      issues: 9,
      reviews: 6,
      restrictedContributions: Math.round(total * 0.28),
      currentStreak: 5,
      longestStreak: 19,
      activeDays: days.filter((d) => d.count > 0).length,
      last7Days: days.slice(-7).reduce((sum, d) => sum + d.count, 0),
      last30Days: days.slice(-30).reduce((sum, d) => sum + d.count, 0),
    },
    calendar: {
      totalContributions: total,
      days,
    },
    languages: [
      { name: "JavaScript", color: "#f1e05a", bytes: 42000, percentage: 38.4 },
      { name: "C++", color: "#f34b7d", bytes: 24000, percentage: 21.9 },
      { name: "Python", color: "#3572A5", bytes: 19500, percentage: 17.8 },
      { name: "C", color: "#555555", bytes: 13200, percentage: 12.1 },
      { name: "Java", color: "#b07219", bytes: 10700, percentage: 9.8 },
    ],
    repos: [
      {
        name: "personal-website",
        nameWithOwner: "mhps-null/personal-website",
        description: "Editorial personal website and playground.",
        url: "https://github.com/mhps-null/personal-website",
        pushedAt: hoursAgo(2),
        stars: 3,
        forks: 0,
        language: "JavaScript",
        branch: "main",
      },
      {
        name: "Operating-System",
        nameWithOwner: "mhps-null/Operating-System",
        description: "Minimal x86 OS kernel in C.",
        url: "https://github.com/mhps-null/Operating-System",
        pushedAt: hoursAgo(38),
        stars: 5,
        forks: 1,
        language: "C",
        branch: "main",
      },
      {
        name: "Semantic-Digital-Library",
        nameWithOwner: "mhps-null/Semantic-Digital-Library",
        description: "Semantic book retrieval using LSA and PCA.",
        url: "https://github.com/mhps-null/Semantic-Digital-Library",
        pushedAt: hoursAgo(96),
        stars: 4,
        forks: 1,
        language: "Python",
        branch: "main",
      },
      {
        name: "Tucil1_13524053",
        nameWithOwner: "mhps-null/Tucil1_13524053",
        description: "Queens LinkedIn desktop solver with Qt.",
        url: "https://github.com/mhps-null/Tucil1_13524053",
        pushedAt: hoursAgo(180),
        stars: 2,
        forks: 0,
        language: "C++",
        branch: "main",
      },
    ],
    pulse: [
      {
        id: "sample-1",
        type: "commit",
        repo: "mhps-null/personal-website",
        repoShort: "personal-website",
        repoUrl: "https://github.com/mhps-null/personal-website",
        branch: "main",
        sha: "1f44181",
        fullSha: "1f44181000000000000000000000000000000000",
        title: "feat: add GitHub live telemetry console in playground",
        body: "Connects Cloudflare Worker + KV cache to GitHub GraphQL API with 365-day heatmap and commit pulse.",
        url: "https://github.com/mhps-null/personal-website",
        date: hoursAgo(2),
        author: "mhps-null",
        language: "JavaScript",
        stats: { additions: 342, deletions: 18, changedFiles: 6 },
      },
      {
        id: "sample-2",
        type: "pr",
        action: "merged",
        number: 12,
        repo: "mhps-null/personal-website",
        repoShort: "personal-website",
        repoUrl: "https://github.com/mhps-null/personal-website",
        title: "Redesign personal website with editorial layout & custom PC page",
        body: "",
        url: "https://github.com/mhps-null/personal-website",
        date: hoursAgo(19),
        stats: { additions: 810, deletions: 420, changedFiles: 14 },
      },
      {
        id: "sample-3",
        type: "commit",
        repo: "mhps-null/Operating-System",
        repoShort: "Operating-System",
        repoUrl: "https://github.com/mhps-null/Operating-System",
        branch: "main",
        sha: "9a3e71b",
        fullSha: "9a3e71b000000000000000000000000000000000",
        title: "kernel: refine keyboard IRQ handler and shell buffer",
        body: "",
        url: "https://github.com/mhps-null/Operating-System",
        date: hoursAgo(38),
        author: "mhps-null",
        language: "C",
        stats: { additions: 64, deletions: 21, changedFiles: 2 },
      },
      {
        id: "sample-4",
        type: "repo",
        action: "created branch",
        repo: "mhps-null/Semantic-Digital-Library",
        repoShort: "Semantic-Digital-Library",
        repoUrl: "https://github.com/mhps-null/Semantic-Digital-Library",
        branch: "perf/pca-cache",
        title: "Created branch perf/pca-cache",
        body: "",
        url: "https://github.com/mhps-null/Semantic-Digital-Library",
        date: hoursAgo(96),
      },
    ],
    meta: {
      username: "mhps-null",
      mode: "sample",
      hasToken: false,
      cache: "sample",
      stale: false,
      ageSeconds: 0,
      fetchedAt: new Date().toISOString(),
      isSample: true,
    },
  };
}

export function useGithubTelemetry() {
  const [data, setData] = useState(() => sharedCache.data);
  const [status, setStatus] = useState(() =>
    sharedCache.data ? "ready" : "loading"
  );
  const [error, setError] = useState(() => sharedCache.error);
  const [needsToken, setNeedsToken] = useState(() => sharedCache.needsToken);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const load = useCallback(async ({ refresh = false, signal } = {}) => {
    if (!refresh && sharedCache.data) {
      const isFresh = Date.now() - sharedCache.fetchedAt < MEMORY_TTL_MS;
      if (isFresh) {
        setData(sharedCache.data);
        setStatus("ready");
        setError(null);
        setNeedsToken(sharedCache.needsToken);
        return;
      }
    }

    if (refresh) {
      setIsRefreshing(true);
    } else if (!sharedCache.data) {
      setStatus("loading");
    }

    try {
      const url = refresh
        ? `${TELEMETRY_ENDPOINT}?refresh=1`
        : TELEMETRY_ENDPOINT;
      const res = await fetch(url, { signal });
      const json = await res.json().catch(() => null);

      if (!res.ok || !json || json.error) {
        const detail = String(json?.detail || json?.error || `HTTP ${res.status}`);
        const rateOrTokenIssue =
          res.status === 502 &&
          (detail.includes("403") || detail.toLowerCase().includes("rate limit"));
        sharedCache = {
          ...sharedCache,
          error: detail,
          needsToken: rateOrTokenIssue,
        };
        setError(detail);
        setNeedsToken(rateOrTokenIssue);
        setStatus(sharedCache.data ? "ready" : "error");
        return;
      }

      sharedCache = {
        data: json,
        fetchedAt: Date.now(),
        error: null,
        needsToken: !json.meta?.hasToken,
      };
      setData(json);
      setError(null);
      setNeedsToken(!json.meta?.hasToken);
      setStatus("ready");
    } catch (err) {
      if (err?.name === "AbortError") return;
      const msg = err instanceof Error ? err.message : "Network error";
      sharedCache = { ...sharedCache, error: msg };
      setError(msg);
      setStatus(sharedCache.data ? "ready" : "error");
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load({ signal: controller.signal });
    return () => controller.abort();
  }, [load]);

  const refreshNow = useCallback(() => {
    load({ refresh: true });
  }, [load]);

  return {
    data,
    status,
    error,
    needsToken,
    isRefreshing,
    refreshNow,
  };
}
