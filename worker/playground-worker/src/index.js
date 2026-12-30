import { buildJobFitMessages, buildPortfolioPrompt, loadKnowledge } from "./knowledge.js";
import { handleMcpRequest } from "./mcp.js";

const CACHE_KEY = "github:telemetry:v2";
const REFRESH_LOCK_KEY = "github:refresh_lock";
const NOW_CACHE_KEY = "now:feed:v3";
const NOW_REFRESH_LOCK_KEY = "now:refresh_lock";
const FRESH_TTL_MS = 5 * 60 * 1000;
const NOW_FRESH_TTL_MS = 60 * 1000;
const KV_TTL_SECONDS = 24 * 60 * 60;
const REFRESH_COOLDOWN_SECONDS = 60;
const NOW_REFRESH_COOLDOWN_MS = 15 * 1000;
const UPSTREAM_TIMEOUT_MS = 8500;
const NOW_UPSTREAM_TIMEOUT_MS = 5500;
const D1_TIMEOUT_MS = 5000;
const TURNSTILE_TIMEOUT_MS = 10000;
const GUESTBOOK_RATE_WINDOW_SEC = 600;
const GUESTBOOK_RATE_MAX = 5;
const UPVOTE_RATE_WINDOW_SEC = 300;
const UPVOTE_RATE_MAX = 30;
const AI_RATE_WINDOW_SEC = 600;
const AI_RATE_MAX = 12;
const AI_DAILY_LIMIT = 180;
const AI_TIMEOUT_MS = 22000;
const AI_MODEL = "@cf/aisingapore/gemma-sea-lion-v4-27b-it";
const JOB_FIT_RATE_WINDOW_SEC = 600;
const JOB_FIT_RATE_MAX = 6;
const JOB_FIT_DAILY_LIMIT = 60;
const JOB_FIT_TIMEOUT_MS = 24000;
const JOB_FIT_MAX_CHARS = 6000;
const CALENDAR_AVAILABILITY_URL =
  "https://contact-form-worker.mhps-null.workers.dev/api/calendar/availability";
const USER_AGENT = "mhps-playground-worker/1.0";

const ALLOWED_EXACT_ORIGINS = new Set([
  "https://mhps.my.id",
  "https://www.mhps.my.id",
  "http://mhps.my.id",
  "http://www.mhps.my.id",
  "https://mhps-null.vercel.app",
  "http://localhost:5173",
  "http://localhost:4173",
  "http://localhost:3000",
  "http://127.0.0.1:5173",
]);

const CONTRIBUTION_LEVEL_MAP = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

const TELEMETRY_GRAPHQL_QUERY = [
  "query PlaygroundTelemetry($login: String!) {",
  "  user(login: $login) {",
  "    login",
  "    name",
  "    avatarUrl",
  "    bio",
  "    url",
  "    followers { totalCount }",
  "    publicRepos: repositories(privacy: PUBLIC, isFork: false) { totalCount }",
  "    contributionsCollection {",
  "      totalCommitContributions",
  "      totalPullRequestContributions",
  "      totalIssueContributions",
  "      totalPullRequestReviewContributions",
  "      restrictedContributionsCount",
  "      contributionCalendar {",
  "        totalContributions",
  "        weeks {",
  "          contributionDays {",
  "            date",
  "            contributionCount",
  "            contributionLevel",
  "            weekday",
  "          }",
  "        }",
  "      }",
  "    }",
  "    recentRepos: repositories(",
  "      first: 8",
  "      privacy: PUBLIC",
  "      ownerAffiliations: OWNER",
  "      orderBy: { field: PUSHED_AT, direction: DESC }",
  "    ) {",
  "      nodes {",
  "        name",
  "        nameWithOwner",
  "        description",
  "        url",
  "        pushedAt",
  "        stargazerCount",
  "        forkCount",
  "        isArchived",
  "        primaryLanguage { name color }",
  "        languages(first: 5, orderBy: { field: SIZE, direction: DESC }) {",
  "          edges { size node { name color } }",
  "        }",
  "        defaultBranchRef {",
  "          name",
  "          target {",
  "            ... on Commit {",
  "              history(first: 6) {",
  "                nodes {",
  "                  oid",
  "                  abbreviatedOid",
  "                  messageHeadline",
  "                  message",
  "                  committedDate",
  "                  url",
  "                  additions",
  "                  deletions",
  "                  changedFiles",
  "                  author { name user { login } }",
  "                }",
  "              }",
  "            }",
  "          }",
  "        }",
  "      }",
  "    }",
  "  }",
  "}",
].join("\n");

function getCorsHeaders(origin) {
  const isAllowed =
    ALLOWED_EXACT_ORIGINS.has(origin) ||
    origin.endsWith(".vercel.app") ||
    origin.endsWith(".mhps.my.id") ||
    origin.startsWith("http://localhost:") ||
    origin.startsWith("http://127.0.0.1:") ||
    origin.startsWith("http://192.168.");

  return {
    "Access-Control-Allow-Origin": isAllowed
      ? origin
      : "https://mhps-null.vercel.app",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers":
      "Content-Type, Accept, MCP-Protocol-Version, Mcp-Session-Id",
    "Access-Control-Expose-Headers": "Mcp-Session-Id, MCP-Protocol-Version",
    Vary: "Origin",
  };
}

function jsonResponse(body, status, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...extraHeaders,
    },
  });
}

function withD1Timeout(promise, ms = D1_TIMEOUT_MS) {
  let timerId;
  const timeout = new Promise((_, reject) => {
    timerId = setTimeout(() => reject(new Error("D1 query timed out")), ms);
  });
  return Promise.race([promise, timeout]).finally(() => {
    clearTimeout(timerId);
  });
}

async function sha256Hex(input) {
  const bytes = new TextEncoder().encode(String(input || ""));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function githubHeaders(token) {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": USER_AGENT,
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (token) {
    headers.Authorization = "Bearer " + token;
  }
  return headers;
}

async function fetchJson(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });
  if (!res.ok) {
    const errBody = await res.text().catch(() => "");
    throw new Error("GitHub " + res.status + ": " + errBody.slice(0, 200));
  }
  return res.json();
}

function extractCommitBody(fullMessage, headline) {
  if (!fullMessage || typeof fullMessage !== "string") return "";
  const lines = fullMessage.split(/\r?\n/);
  if (lines.length <= 1) return "";
  const rest = lines.slice(1).join("\n").trim();
  if (!rest || rest === headline) return "";
  return rest.slice(0, 400);
}

function computeStreakStats(weeks) {
  const days = [];
  for (const week of weeks || []) {
    for (const day of week.contributionDays || []) {
      days.push({
        date: day.date,
        count: day.contributionCount || 0,
        level: CONTRIBUTION_LEVEL_MAP[day.contributionLevel] ?? 0,
        weekday: day.weekday,
      });
    }
  }

  days.sort((a, b) => a.date.localeCompare(b.date));

  let longestStreak = 0;
  let running = 0;
  let activeDays = 0;

  for (const d of days) {
    if (d.count > 0) {
      running += 1;
      activeDays += 1;
      if (running > longestStreak) longestStreak = running;
    } else {
      running = 0;
    }
  }

  let currentStreak = 0;
  if (days.length > 0) {
    let idx = days.length - 1;
    if (days[idx].count === 0 && idx > 0 && days[idx - 1].count > 0) {
      idx -= 1;
    }
    while (idx >= 0 && days[idx].count > 0) {
      currentStreak += 1;
      idx -= 1;
    }
  }

  const last7Days = days.slice(-7).reduce((sum, d) => sum + d.count, 0);
  const last30Days = days.slice(-30).reduce((sum, d) => sum + d.count, 0);

  return {
    days,
    currentStreak,
    longestStreak,
    activeDays,
    last7Days,
    last30Days,
  };
}

function computeLanguages(repos) {
  const totals = new Map();
  let grandTotal = 0;

  for (const repo of repos || []) {
    if (repo.isArchived) continue;
    const edges = repo.languages?.edges || [];
    for (const edge of edges) {
      const name = edge?.node?.name;
      const size = edge?.size || 0;
      if (!name || size <= 0) continue;
      const prev = totals.get(name) || {
        name,
        color: edge.node.color || "#65645f",
        bytes: 0,
      };
      prev.bytes += size;
      totals.set(name, prev);
      grandTotal += size;
    }
  }

  if (grandTotal === 0) return [];

  return Array.from(totals.values())
    .sort((a, b) => b.bytes - a.bytes)
    .slice(0, 6)
    .map((item) => ({
      ...item,
      percentage: Number(((item.bytes / grandTotal) * 100).toFixed(1)),
    }));
}

function normalizeGraphqlRepos(repos) {
  return (repos || []).map((repo) => ({
    name: repo.name,
    nameWithOwner: repo.nameWithOwner,
    description: repo.description || "",
    url: repo.url,
    pushedAt: repo.pushedAt,
    stars: repo.stargazerCount || 0,
    forks: repo.forkCount || 0,
    language: repo.primaryLanguage?.name || null,
    languageColor: repo.primaryLanguage?.color || null,
    branch: repo.defaultBranchRef?.name || "main",
  }));
}

function buildUnifiedPulse(graphqlRepos, publicEvents, username) {
  const items = [];
  const seenCommitShas = new Set();

  for (const repo of graphqlRepos || []) {
    const branch = repo.defaultBranchRef?.name || "main";
    const commits = repo.defaultBranchRef?.target?.history?.nodes || [];
    for (const commit of commits) {
      if (!commit?.oid || seenCommitShas.has(commit.oid)) continue;
      seenCommitShas.add(commit.oid);
      items.push({
        id: "commit-" + commit.oid,
        type: "commit",
        repo: repo.nameWithOwner,
        repoShort: repo.name,
        repoUrl: repo.url,
        branch,
        sha: commit.abbreviatedOid,
        fullSha: commit.oid,
        title: commit.messageHeadline,
        body: extractCommitBody(commit.message, commit.messageHeadline),
        url: commit.url,
        date: commit.committedDate,
        author: commit.author?.user?.login || commit.author?.name || username,
        language: repo.primaryLanguage?.name || null,
        stats: {
          additions: commit.additions ?? null,
          deletions: commit.deletions ?? null,
          changedFiles: commit.changedFiles ?? null,
        },
      });
    }
  }

  for (const event of publicEvents || []) {
    if (event.public === false) continue;
    const repoName = event.repo?.name || "";
    const repoShort = repoName.includes("/")
      ? repoName.split("/")[1]
      : repoName;
    const repoUrl = repoName ? "https://github.com/" + repoName : "#";

    if (event.type === "PullRequestEvent" && event.payload?.pull_request) {
      const pr = event.payload.pull_request;
      const action =
        event.payload.action === "closed" && pr.merged
          ? "merged"
          : event.payload.action || "updated";
      items.push({
        id: "pr-" + event.id,
        type: "pr",
        action,
        number: pr.number,
        repo: repoName,
        repoShort,
        repoUrl,
        title: pr.title || "PR #" + pr.number,
        body: "",
        url: pr.html_url || repoUrl,
        date: event.created_at,
        stats: {
          additions: pr.additions ?? null,
          deletions: pr.deletions ?? null,
          changedFiles: pr.changed_files ?? null,
        },
      });
    } else if (event.type === "IssuesEvent" && event.payload?.issue) {
      const issue = event.payload.issue;
      items.push({
        id: "issue-" + event.id,
        type: "issue",
        action: event.payload.action || "opened",
        number: issue.number,
        repo: repoName,
        repoShort,
        repoUrl,
        title: issue.title || "Issue #" + issue.number,
        body: "",
        url: issue.html_url || repoUrl,
        date: event.created_at,
      });
    } else if (event.type === "CreateEvent") {
      const refType = event.payload?.ref_type || "branch";
      const ref = event.payload?.ref || "";
      items.push({
        id: "create-" + event.id,
        type: "repo",
        action: "created " + refType,
        repo: repoName,
        repoShort,
        repoUrl,
        branch: ref || undefined,
        title: ref
          ? "Created " + refType + " " + ref
          : "Initialized repository " + repoShort,
        body: event.payload?.description || "",
        url: repoUrl,
        date: event.created_at,
      });
    } else if (event.type === "ReleaseEvent" && event.payload?.release) {
      const rel = event.payload.release;
      items.push({
        id: "release-" + event.id,
        type: "repo",
        action: "released",
        repo: repoName,
        repoShort,
        repoUrl,
        title: "Released " + rel.tag_name + (rel.name ? " — " + rel.name : ""),
        body: "",
        url: rel.html_url || repoUrl,
        date: event.created_at,
      });
    } else if (event.type === "PushEvent") {
      const branch = (event.payload?.ref || "").replace("refs/heads/", "");
      const payloadCommits = Array.isArray(event.payload?.commits)
        ? event.payload.commits
        : [];
      const newCommits = payloadCommits.filter(
        (c) => c?.sha && !seenCommitShas.has(c.sha)
      );

      if (newCommits.length > 0) {
        for (const c of newCommits.slice(-3)) {
          seenCommitShas.add(c.sha);
          const lines = String(c.message || "").split(/\r?\n/);
          const headline = lines[0] || "Commit";
          items.push({
            id: "event-commit-" + c.sha,
            type: "commit",
            repo: repoName,
            repoShort,
            repoUrl,
            branch: branch || "main",
            sha: c.sha.slice(0, 7),
            fullSha: c.sha,
            title: headline,
            body: lines.slice(1).join("\n").trim().slice(0, 400),
            url: "https://github.com/" + repoName + "/commit/" + c.sha,
            date: event.created_at,
            author: c.author?.name || username,
          });
        }
      } else if (
        event.payload?.head &&
        !seenCommitShas.has(event.payload.head)
      ) {
        seenCommitShas.add(event.payload.head);
        const count = event.payload?.size || 1;
        items.push({
          id: "push-" + event.id,
          type: "commit",
          repo: repoName,
          repoShort,
          repoUrl,
          branch: branch || "main",
          sha: event.payload.head.slice(0, 7),
          fullSha: event.payload.head,
          title:
            "Pushed " +
            count +
            " commit" +
            (count > 1 ? "s" : "") +
            " to " +
            (branch || "main"),
          body: "",
          url:
            "https://github.com/" +
            repoName +
            "/commit/" +
            event.payload.head,
          date: event.created_at,
          author: username,
        });
      }
    }
  }

  items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  return items.slice(0, 24);
}

async function fetchGraphqlTelemetry(username, token) {
  const [gqlRes, eventsRes] = await Promise.allSettled([
    fetchJson("https://api.github.com/graphql", {
      method: "POST",
      headers: {
        ...githubHeaders(token),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query: TELEMETRY_GRAPHQL_QUERY,
        variables: { login: username },
      }),
    }),
    fetchJson(
      "https://api.github.com/users/" +
        encodeURIComponent(username) +
        "/events/public?per_page=40",
      { headers: githubHeaders(token) }
    ),
  ]);

  if (gqlRes.status !== "fulfilled") {
    throw gqlRes.reason;
  }

  const gqlJson = gqlRes.value;
  if (gqlJson.errors?.length) {
    throw new Error(gqlJson.errors[0].message || "GitHub GraphQL error");
  }

  const user = gqlJson.data?.user;
  if (!user) {
    throw new Error("GitHub user '" + username + "' not found");
  }

  const calendar = user.contributionsCollection?.contributionCalendar;
  const streak = computeStreakStats(calendar?.weeks || []);
  const repos = user.recentRepos?.nodes || [];
  const publicEvents =
    eventsRes.status === "fulfilled" && Array.isArray(eventsRes.value)
      ? eventsRes.value
      : [];

  const pulse = buildUnifiedPulse(repos, publicEvents, username);
  const languages = computeLanguages(repos);
  const normalizedRepos = normalizeGraphqlRepos(repos);

  return {
    profile: {
      login: user.login,
      name: user.name || user.login,
      avatarUrl: user.avatarUrl,
      bio: user.bio || "",
      url: user.url,
      followers: user.followers?.totalCount ?? 0,
      publicRepos: user.publicRepos?.totalCount ?? 0,
    },
    summary: {
      totalContributions: calendar?.totalContributions ?? 0,
      publicCommitContributions:
        user.contributionsCollection?.totalCommitContributions ?? 0,
      pullRequests:
        user.contributionsCollection?.totalPullRequestContributions ?? 0,
      issues: user.contributionsCollection?.totalIssueContributions ?? 0,
      reviews:
        user.contributionsCollection?.totalPullRequestReviewContributions ?? 0,
      restrictedContributions:
        user.contributionsCollection?.restrictedContributionsCount ?? 0,
      currentStreak: streak.currentStreak,
      longestStreak: streak.longestStreak,
      activeDays: streak.activeDays,
      last7Days: streak.last7Days,
      last30Days: streak.last30Days,
    },
    calendar: {
      totalContributions: calendar?.totalContributions ?? 0,
      days: streak.days,
    },
    languages,
    repos: normalizedRepos,
    pulse,
    meta: {
      username,
      mode: "graphql",
      hasToken: true,
      fetchedAt: new Date().toISOString(),
    },
  };
}

async function fetchPublicRestTelemetry(username) {
  const headers = githubHeaders(null);
  const [user, repos, events] = await Promise.all([
    fetchJson(
      "https://api.github.com/users/" + encodeURIComponent(username),
      { headers }
    ),
    fetchJson(
      "https://api.github.com/users/" +
        encodeURIComponent(username) +
        "/repos?sort=pushed&per_page=8&type=owner",
      { headers }
    ),
    fetchJson(
      "https://api.github.com/users/" +
        encodeURIComponent(username) +
        "/events/public?per_page=40",
      { headers }
    ).catch(() => []),
  ]);

  const nonForkRepos = (Array.isArray(repos) ? repos : []).filter(
    (r) => !r.private
  );
  const topReposForCommits = nonForkRepos.slice(0, 4);

  const commitResults = await Promise.allSettled(
    topReposForCommits.map((repo) =>
      fetchJson(
        "https://api.github.com/repos/" + repo.full_name + "/commits?per_page=4",
        { headers }
      ).then((commits) => ({ repo, commits }))
    )
  );

  const syntheticGraphqlRepos = [];
  for (const res of commitResults) {
    if (res.status !== "fulfilled") continue;
    const { repo, commits } = res.value;
    syntheticGraphqlRepos.push({
      name: repo.name,
      nameWithOwner: repo.full_name,
      url: repo.html_url,
      primaryLanguage: repo.language ? { name: repo.language } : null,
      defaultBranchRef: {
        name: repo.default_branch || "main",
        target: {
          history: {
            nodes: (Array.isArray(commits) ? commits : []).map((c) => {
              const fullMsg = c.commit?.message || "";
              const headline = fullMsg.split(/\r?\n/)[0] || "Commit";
              return {
                oid: c.sha,
                abbreviatedOid: c.sha?.slice(0, 7),
                messageHeadline: headline,
                message: fullMsg,
                committedDate: c.commit?.author?.date,
                url: c.html_url,
                additions: null,
                deletions: null,
                changedFiles: null,
                author: {
                  name: c.commit?.author?.name,
                  user: c.author ? { login: c.author.login } : null,
                },
              };
            }),
          },
        },
      },
    });
  }

  const pulse = buildUnifiedPulse(
    syntheticGraphqlRepos,
    Array.isArray(events) ? events : [],
    username
  );

  const langCounts = new Map();
  let langTotal = 0;
  for (const repo of nonForkRepos) {
    if (!repo.language) continue;
    langCounts.set(repo.language, (langCounts.get(repo.language) || 0) + 1);
    langTotal += 1;
  }

  const languages = Array.from(langCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, count]) => ({
      name,
      color: "#65645f",
      bytes: count,
      percentage: Number(((count / Math.max(1, langTotal)) * 100).toFixed(1)),
    }));

  return {
    profile: {
      login: user.login,
      name: user.name || user.login,
      avatarUrl: user.avatar_url,
      bio: user.bio || "",
      url: user.html_url,
      followers: user.followers ?? 0,
      publicRepos: user.public_repos ?? 0,
    },
    summary: null,
    calendar: null,
    languages,
    repos: nonForkRepos.map((repo) => ({
      name: repo.name,
      nameWithOwner: repo.full_name,
      description: repo.description || "",
      url: repo.html_url,
      pushedAt: repo.pushed_at,
      stars: repo.stargazers_count || 0,
      forks: repo.forks_count || 0,
      language: repo.language || null,
      languageColor: null,
      branch: repo.default_branch || "main",
    })),
    pulse,
    meta: {
      username,
      mode: "public-rest",
      hasToken: false,
      fetchedAt: new Date().toISOString(),
    },
  };
}

async function handleGithubTelemetry(request, env, ctx, corsHeaders) {
  const url = new URL(request.url);
  const wantsRefresh = url.searchParams.get("refresh") === "1";
  const username = (env.GITHUB_USERNAME || "mhps-null").trim();
  const hasToken = Boolean(env.GITHUB_TOKEN && env.GITHUB_TOKEN.trim());

  const cached = env.PLAYGROUND_KV
    ? await env.PLAYGROUND_KV.get(CACHE_KEY, "json")
    : null;

  const now = Date.now();
  const cacheAgeMs = cached?.cachedAt ? now - cached.cachedAt : Infinity;
  const cacheMatchesMode = cached ? cached.hasToken === hasToken : false;

  if (wantsRefresh && env.PLAYGROUND_KV) {
    const lock = await env.PLAYGROUND_KV.get(REFRESH_LOCK_KEY, "json");
    if (lock?.until && lock.until > now && cached?.payload && cacheMatchesMode) {
      const cooldownSeconds = Math.max(
        1,
        Math.ceil((lock.until - now) / 1000)
      );
      return jsonResponse(
        {
          ...cached.payload,
          meta: {
            ...cached.payload.meta,
            cache: "cooldown",
            stale: cacheAgeMs >= FRESH_TTL_MS,
            ageSeconds: Math.floor(cacheAgeMs / 1000),
            refreshBlocked: true,
            cooldownSeconds,
          },
        },
        200,
        {
          ...corsHeaders,
          "Cache-Control": "no-store",
        }
      );
    }

    ctx.waitUntil(
      env.PLAYGROUND_KV.put(
        REFRESH_LOCK_KEY,
        JSON.stringify({ until: now + REFRESH_COOLDOWN_SECONDS * 1000 }),
        { expirationTtl: REFRESH_COOLDOWN_SECONDS }
      )
    );
  } else if (cached?.payload && cacheMatchesMode && cacheAgeMs < FRESH_TTL_MS) {
    return jsonResponse(
      {
        ...cached.payload,
        meta: {
          ...cached.payload.meta,
          cache: "hit",
          stale: false,
          ageSeconds: Math.floor(cacheAgeMs / 1000),
        },
      },
      200,
      {
        ...corsHeaders,
        "Cache-Control": "public, max-age=60",
      }
    );
  }

  try {
    const payload = hasToken
      ? await fetchGraphqlTelemetry(username, env.GITHUB_TOKEN.trim())
      : await fetchPublicRestTelemetry(username);

    if (env.PLAYGROUND_KV) {
      ctx.waitUntil(
        env.PLAYGROUND_KV.put(
          CACHE_KEY,
          JSON.stringify({
            cachedAt: now,
            hasToken,
            payload,
          }),
          { expirationTtl: KV_TTL_SECONDS }
        )
      );
    }

    console.log(
      JSON.stringify({
        event: "github_telemetry_fetched",
        username,
        mode: payload.meta.mode,
        pulseCount: payload.pulse.length,
        refresh: wantsRefresh,
      })
    );

    return jsonResponse(
      {
        ...payload,
        meta: {
          ...payload.meta,
          cache: "miss",
          stale: false,
          ageSeconds: 0,
        },
      },
      200,
      {
        ...corsHeaders,
        "Cache-Control": wantsRefresh ? "no-store" : "public, max-age=60",
      }
    );
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error(
      JSON.stringify({
        event: "github_telemetry_error",
        username,
        error: errMsg,
      })
    );

    if (cached?.payload) {
      return jsonResponse(
        {
          ...cached.payload,
          meta: {
            ...cached.payload.meta,
            cache: "stale-fallback",
            stale: true,
            ageSeconds: Math.floor(cacheAgeMs / 1000),
            warning: errMsg,
          },
        },
        200,
        {
          ...corsHeaders,
          "Cache-Control": "no-store",
        }
      );
    }

    return jsonResponse(
      {
        error: "Unable to fetch GitHub telemetry right now.",
        detail: errMsg,
      },
      502,
      corsHeaders
    );
  }
}

function normalizeWebsiteUrl(rawUrl) {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return { ok: true, value: null };
  const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)
    ? trimmed
    : "https://" + trimmed;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { ok: false, error: "Website URL must use http or https." };
    }
    if (!parsed.hostname || !parsed.hostname.includes(".")) {
      return { ok: false, error: "Please enter a valid website URL." };
    }
    return { ok: true, value: parsed.toString().slice(0, 180) };
  } catch {
    return { ok: false, error: "Please enter a valid website URL." };
  }
}

async function verifyTurnstileToken({ token, remoteip, env }) {
  const secret = (env.TURNSTILE_SECRET || "").trim();
  const expectedHostnames = new Set(
    (env.TURNSTILE_HOSTNAMES || "")
      .split(",")
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean)
  );

  if (!secret || expectedHostnames.size === 0) {
    return { ok: false, status: 503, error: "Turnstile verification is not configured." };
  }

  if (typeof token !== "string" || token.length === 0 || token.length > 2048) {
    return { ok: false, status: 403, error: "Missing or invalid Turnstile token." };
  }

  let result;
  try {
    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        signal: AbortSignal.timeout(TURNSTILE_TIMEOUT_MS),
        body: new URLSearchParams({
          secret,
          response: token,
          remoteip,
        }),
      }
    );
    if (!res.ok) {
      throw new Error("siteverify HTTP " + res.status);
    }
    result = await res.json();
  } catch (err) {
    console.error(
      JSON.stringify({
        event: "turnstile_siteverify_error",
        error: err instanceof Error ? err.message : String(err),
      })
    );
    return { ok: false, status: 403, error: "Security verification unavailable." };
  }

  const hostname = String(result.hostname || "").toLowerCase();
  if (
    !result.success ||
    result.action !== "guestbook" ||
    !expectedHostnames.has(hostname)
  ) {
    console.error(
      JSON.stringify({
        event: "turnstile_rejected",
        success: Boolean(result.success),
        action: result.action || null,
        hostname: hostname || null,
        errorCodes: result["error-codes"] || [],
      })
    );
    return {
      ok: false,
      status: 403,
      error: "Security verification failed. Please retry.",
      errorCodes: result["error-codes"] || [],
    };
  }

  return { ok: true };
}

async function handleGetGuestbook(request, env, corsHeaders) {
  if (!env.PLAYGROUND_DB) {
    return jsonResponse(
      { error: "D1 database binding is unavailable." },
      503,
      corsHeaders
    );
  }

  const url = new URL(request.url);
  const sort = url.searchParams.get("sort") === "top" ? "top" : "latest";
  const rawLimit = Number.parseInt(url.searchParams.get("limit") || "24", 10);
  const rawOffset = Number.parseInt(url.searchParams.get("offset") || "0", 10);
  const limit = Number.isFinite(rawLimit)
    ? Math.max(1, Math.min(50, rawLimit))
    : 24;
  const offset = Number.isFinite(rawOffset)
    ? Math.max(0, Math.min(10000, rawOffset))
    : 0;

  const clientIp =
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-real-ip") ||
    "unknown-ip";

  const orderClause =
    sort === "top"
      ? "ORDER BY upvotes DESC, created_at DESC"
      : "ORDER BY created_at DESC";

  try {
    const voterHash = await sha256Hex("vote:" + clientIp);
    const listStmt = env.PLAYGROUND_DB.prepare(
      "SELECT id, name, handle, website, message, upvotes, created_at FROM guestbook_entries " +
        orderClause +
        " LIMIT ? OFFSET ?"
    ).bind(limit, offset);
    const countStmt = env.PLAYGROUND_DB.prepare(
      "SELECT COUNT(*) AS total FROM guestbook_entries"
    );
    const votesStmt = env.PLAYGROUND_DB.prepare(
      "SELECT entry_id FROM guestbook_votes WHERE voter_hash = ?"
    ).bind(voterHash);

    const [listRes, countRes, votesRes] = await withD1Timeout(
      env.PLAYGROUND_DB.batch([listStmt, countStmt, votesStmt])
    );

    const votedSet = new Set(
      (votesRes?.results || []).map((row) => row.entry_id)
    );
    const entries = (listRes?.results || []).map((entry) => ({
      ...entry,
      upvotes: entry.upvotes ?? 0,
      voted: votedSet.has(entry.id),
    }));
    const total = countRes?.results?.[0]?.total ?? entries.length;

    return jsonResponse(
      {
        entries,
        total,
        sort,
        hasMore: offset + entries.length < total,
        meta: {
          region: listRes?.meta?.served_by_region ?? null,
          durationMs:
            typeof listRes?.meta?.duration === "number"
              ? Number(listRes.meta.duration.toFixed(2))
              : null,
        },
      },
      200,
      {
        ...corsHeaders,
        "Cache-Control": "no-store",
      }
    );
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error(
      JSON.stringify({
        event: "guestbook_list_error",
        error: errMsg,
      })
    );
    return jsonResponse(
      { error: "Unable to load guestbook entries right now." },
      500,
      corsHeaders
    );
  }
}

async function handlePostGuestbook(request, env, ctx, corsHeaders) {
  if (!env.PLAYGROUND_DB) {
    return jsonResponse(
      { error: "D1 database binding is unavailable." },
      503,
      corsHeaders
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON payload." }, 400, corsHeaders);
  }

  if (!body || typeof body !== "object") {
    return jsonResponse({ error: "Invalid request body." }, 400, corsHeaders);
  }

  const clientIp =
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-real-ip") ||
    "unknown-ip";

  let rlKey = null;
  let rlRecord = null;
  const now = Date.now();

  if (env.PLAYGROUND_KV) {
    const ipHash = await sha256Hex(clientIp);
    rlKey = "guestbook:rl:" + ipHash;
    rlRecord = await env.PLAYGROUND_KV.get(rlKey, "json");

    if (
      rlRecord &&
      rlRecord.resetAt > now &&
      rlRecord.count >= GUESTBOOK_RATE_MAX
    ) {
      const waitSec = Math.max(1, Math.ceil((rlRecord.resetAt - now) / 1000));
      return jsonResponse(
        {
          error:
            "Too many guestbook posts from your IP. Please try again in " +
            waitSec +
            "s.",
          code: "RATE_LIMITED",
        },
        429,
        {
          ...corsHeaders,
          "Retry-After": String(waitSec),
        }
      );
    }
  }

  const cleanName = String(body.name || "")
    .replace(/\s+/g, " ")
    .trim();
  const cleanHandle = String(body.handle || "")
    .replace(/\s+/g, " ")
    .trim();
  const cleanMessage = String(body.message || "").trim();
  const turnstileToken =
    body.turnstileToken || body["cf-turnstile-response"] || "";

  if (!cleanName || cleanName.length > 60) {
    return jsonResponse(
      { error: "Name is required (max 60 characters)." },
      400,
      corsHeaders
    );
  }
  if (cleanHandle.length > 40) {
    return jsonResponse(
      { error: "Handle/affiliation must be 40 characters or less." },
      400,
      corsHeaders
    );
  }
  if (!cleanMessage || cleanMessage.length > 280) {
    return jsonResponse(
      { error: "Message is required (max 280 characters)." },
      400,
      corsHeaders
    );
  }

  const websiteCheck = normalizeWebsiteUrl(body.website);
  if (!websiteCheck.ok) {
    return jsonResponse({ error: websiteCheck.error }, 400, corsHeaders);
  }

  if (env.PLAYGROUND_KV && rlKey) {
    const nextCount = rlRecord && rlRecord.resetAt > now ? rlRecord.count + 1 : 1;
    const nextResetAt =
      rlRecord && rlRecord.resetAt > now
        ? rlRecord.resetAt
        : now + GUESTBOOK_RATE_WINDOW_SEC * 1000;
    const ttl = Math.max(60, Math.ceil((nextResetAt - now) / 1000));

    ctx.waitUntil(
      env.PLAYGROUND_KV.put(
        rlKey,
        JSON.stringify({ count: nextCount, resetAt: nextResetAt }),
        { expirationTtl: ttl }
      )
    );
  }

  const verification = await verifyTurnstileToken({
    token: turnstileToken,
    remoteip: clientIp,
    env,
  });

  if (!verification.ok) {
    return jsonResponse(
      {
        error: verification.error,
        code: "TURNSTILE_FAILED",
        errorCodes: verification.errorCodes || [],
      },
      verification.status,
      corsHeaders
    );
  }

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  try {
    const insertRes = await withD1Timeout(
      env.PLAYGROUND_DB.prepare(
        "INSERT INTO guestbook_entries (id, name, handle, website, message, upvotes, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)"
      )
        .bind(
          id,
          cleanName,
          cleanHandle || null,
          websiteCheck.value,
          cleanMessage,
          createdAt
        )
        .run()
    );

    console.log(
      JSON.stringify({
        event: "guestbook_entry_created",
        id,
        region: insertRes?.meta?.served_by_region ?? null,
      })
    );

    return jsonResponse(
      {
        success: true,
        entry: {
          id,
          name: cleanName,
          handle: cleanHandle || null,
          website: websiteCheck.value,
          message: cleanMessage,
          upvotes: 0,
          voted: false,
          created_at: createdAt,
        },
        meta: {
          region: insertRes?.meta?.served_by_region ?? null,
          durationMs:
            typeof insertRes?.meta?.duration === "number"
              ? Number(insertRes.meta.duration.toFixed(2))
              : null,
        },
      },
      201,
      {
        ...corsHeaders,
        "Cache-Control": "no-store",
      }
    );
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error(
      JSON.stringify({
        event: "guestbook_insert_error",
        error: errMsg,
      })
    );
    return jsonResponse(
      { error: "Could not save your entry. Please try again." },
      500,
      corsHeaders
    );
  }
}

async function handleUpvoteGuestbook(request, env, ctx, corsHeaders) {
  if (!env.PLAYGROUND_DB) {
    return jsonResponse(
      { error: "D1 database binding is unavailable." },
      503,
      corsHeaders
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON payload." }, 400, corsHeaders);
  }

  const entryId = typeof body?.entryId === "string" ? body.entryId.trim() : "";
  if (!entryId || entryId.length > 64) {
    return jsonResponse({ error: "Invalid entryId." }, 400, corsHeaders);
  }

  const clientIp =
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-real-ip") ||
    "unknown-ip";

  if (env.PLAYGROUND_KV) {
    const ipHash = await sha256Hex(clientIp);
    const rlKey = "guestbook:vote_rl:" + ipHash;
    const rlRecord = await env.PLAYGROUND_KV.get(rlKey, "json");
    const now = Date.now();

    if (
      rlRecord &&
      rlRecord.resetAt > now &&
      rlRecord.count >= UPVOTE_RATE_MAX
    ) {
      const waitSec = Math.max(1, Math.ceil((rlRecord.resetAt - now) / 1000));
      return jsonResponse(
        {
          error: "Too many reactions. Please wait " + waitSec + "s.",
          code: "RATE_LIMITED",
        },
        429,
        {
          ...corsHeaders,
          "Retry-After": String(waitSec),
        }
      );
    }

    const nextCount = rlRecord && rlRecord.resetAt > now ? rlRecord.count + 1 : 1;
    const nextResetAt =
      rlRecord && rlRecord.resetAt > now
        ? rlRecord.resetAt
        : now + UPVOTE_RATE_WINDOW_SEC * 1000;
    const ttl = Math.max(60, Math.ceil((nextResetAt - now) / 1000));

    ctx.waitUntil(
      env.PLAYGROUND_KV.put(
        rlKey,
        JSON.stringify({ count: nextCount, resetAt: nextResetAt }),
        { expirationTtl: ttl }
      )
    );
  }

  try {
    const voterHash = await sha256Hex("vote:" + clientIp);
    const entryRow = await withD1Timeout(
      env.PLAYGROUND_DB.prepare("SELECT id FROM guestbook_entries WHERE id = ?")
        .bind(entryId)
        .first()
    );

    if (!entryRow) {
      return jsonResponse({ error: "Entry not found." }, 404, corsHeaders);
    }

    const existingVote = await withD1Timeout(
      env.PLAYGROUND_DB.prepare(
        "SELECT 1 AS present FROM guestbook_votes WHERE entry_id = ? AND voter_hash = ?"
      )
        .bind(entryId, voterHash)
        .first()
    );

    const isRemoving = Boolean(existingVote);
    const mutateStmt = isRemoving
      ? env.PLAYGROUND_DB.prepare(
          "DELETE FROM guestbook_votes WHERE entry_id = ? AND voter_hash = ?"
        ).bind(entryId, voterHash)
      : env.PLAYGROUND_DB.prepare(
          "INSERT OR IGNORE INTO guestbook_votes (entry_id, voter_hash, created_at) VALUES (?, ?, ?)"
        ).bind(entryId, voterHash, new Date().toISOString());

    const syncCountStmt = env.PLAYGROUND_DB.prepare(
      "UPDATE guestbook_entries SET upvotes = (SELECT COUNT(*) FROM guestbook_votes WHERE entry_id = ?) WHERE id = ?"
    ).bind(entryId, entryId);

    const readCountStmt = env.PLAYGROUND_DB.prepare(
      "SELECT upvotes FROM guestbook_entries WHERE id = ?"
    ).bind(entryId);

    const [, , readRes] = await withD1Timeout(
      env.PLAYGROUND_DB.batch([mutateStmt, syncCountStmt, readCountStmt])
    );

    const upvotes = readRes?.results?.[0]?.upvotes ?? 0;

    return jsonResponse(
      {
        success: true,
        entryId,
        voted: !isRemoving,
        upvotes,
      },
      200,
      {
        ...corsHeaders,
        "Cache-Control": "no-store",
      }
    );
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error(
      JSON.stringify({
        event: "guestbook_upvote_error",
        entryId,
        error: errMsg,
      })
    );
    return jsonResponse(
      { error: "Unable to update upvote right now." },
      500,
      corsHeaders
    );
  }
}

async function fetchDiscordPresence(discordUserId) {
  if (!discordUserId) {
    return {
      status: "setup_required",
      configured: false,
      userId: null,
      discordStatus: "offline",
      activities: [],
      customStatus: null,
    };
  }

  try {
    const res = await fetch(
      "https://api.lanyard.rest/v1/users/" + encodeURIComponent(discordUserId),
      {
        headers: { "User-Agent": USER_AGENT },
        signal: AbortSignal.timeout(NOW_UPSTREAM_TIMEOUT_MS),
      }
    );
    const json = await res.json().catch(() => null);

    if (res.status === 404 && json?.error?.code === "user_not_monitored") {
      return {
        status: "setup_required",
        configured: false,
        userId: discordUserId,
        discordStatus: "offline",
        activities: [],
        customStatus: null,
        note: "Join the Lanyard Discord server so presence can be indexed.",
      };
    }

    if (!res.ok || !json?.success || !json?.data) {
      throw new Error("Lanyard HTTP " + res.status);
    }

    const d = json.data;
    const rawActivities = Array.isArray(d.activities) ? d.activities : [];
    const customAct = rawActivities.find((a) => a.type === 4);
    const activities = rawActivities
      .filter((a) => a.type !== 4)
      .map((a) => ({
        id: a.id || a.name,
        name: a.name || "Activity",
        type: a.type ?? 0,
        details: a.details || null,
        state: a.state || null,
        startedAt: a.timestamps?.start || null,
      }));

    return {
      status: "live",
      configured: true,
      userId: discordUserId,
      username: d.discord_user?.global_name || d.discord_user?.username || null,
      discordStatus: d.discord_status || "offline",
      activePlatforms: {
        desktop: Boolean(d.active_on_discord_desktop),
        mobile: Boolean(d.active_on_discord_mobile),
        web: Boolean(d.active_on_discord_web),
      },
      customStatus: customAct?.state || null,
      activities,
      spotify:
        d.listening_to_spotify && d.spotify
          ? {
              song: d.spotify.song,
              artist: d.spotify.artist,
              album: d.spotify.album,
              albumArtUrl: d.spotify.album_art_url || null,
            }
          : null,
    };
  } catch (err) {
    return {
      status: "error",
      configured: true,
      userId: discordUserId,
      discordStatus: "offline",
      activities: [],
      customStatus: null,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

function extractYouTubePlaylistId(rawInput) {
  const value = (rawInput || "").trim();
  if (!value) return "";
  if (value.startsWith("http://") || value.startsWith("https://")) {
    try {
      const parsed = new URL(value);
      const listId = parsed.searchParams.get("list");
      return listId ? listId.trim() : "";
    } catch {
      return "";
    }
  }
  return value;
}

async function fetchYouTubePlaylist(rawPlaylistInput, apiKey) {
  const playlistId = extractYouTubePlaylistId(rawPlaylistInput);

  if (!playlistId || !apiKey) {
    return {
      status: "setup_required",
      configured: false,
      source: "youtube_playlist",
      playlist: null,
      tracks: [],
    };
  }

  const base = "https://www.googleapis.com/youtube/v3";

  try {
    const playlistPromise = fetch(
      base +
        "/playlists?part=snippet,contentDetails&id=" +
        encodeURIComponent(playlistId) +
        "&key=" +
        encodeURIComponent(apiKey),
      {
        headers: { "User-Agent": USER_AGENT },
        signal: AbortSignal.timeout(NOW_UPSTREAM_TIMEOUT_MS),
      }
    );

    const rawItems = [];
    let nextPageToken = "";
    let pageCount = 0;
    let firstPageMetaTotal = null;

    while (pageCount < 6) {
      const pageUrl =
        base +
        "/playlistItems?part=snippet,contentDetails&maxResults=50&playlistId=" +
        encodeURIComponent(playlistId) +
        "&key=" +
        encodeURIComponent(apiKey) +
        (nextPageToken ? "&pageToken=" + encodeURIComponent(nextPageToken) : "");

      const itemsRes = await fetch(pageUrl, {
        headers: { "User-Agent": USER_AGENT },
        signal: AbortSignal.timeout(NOW_UPSTREAM_TIMEOUT_MS),
      });
      const itemsJson = await itemsRes.json().catch(() => null);

      if (!itemsRes.ok || itemsJson?.error) {
        if (pageCount === 0) {
          throw new Error(
            itemsJson?.error?.message || "YouTube API HTTP " + itemsRes.status
          );
        }
        break;
      }

      if (firstPageMetaTotal == null && itemsJson?.pageInfo?.totalResults != null) {
        firstPageMetaTotal = itemsJson.pageInfo.totalResults;
      }

      if (Array.isArray(itemsJson?.items)) {
        rawItems.push(...itemsJson.items);
      }

      nextPageToken = itemsJson?.nextPageToken || "";
      pageCount += 1;
      if (!nextPageToken) break;
    }

    const playlistRes = await playlistPromise;
    const playlistJson = await playlistRes.json().catch(() => null);
    const playlistMeta = playlistJson?.items?.[0] || null;

    const tracks = rawItems
      .map((item) => {
        const snippet = item?.snippet || {};
        const title = snippet.title || "";
        const videoId =
          snippet.resourceId?.videoId || item?.contentDetails?.videoId || null;
        if (
          !videoId ||
          title === "Deleted video" ||
          title === "Private video"
        ) {
          return null;
        }

        const thumbs = snippet.thumbnails || {};
        const thumbnailUrl =
          thumbs.high?.url ||
          thumbs.medium?.url ||
          thumbs.standard?.url ||
          thumbs.default?.url ||
          "https://i.ytimg.com/vi/" + encodeURIComponent(videoId) + "/hqdefault.jpg";

        const rawArtist =
          snippet.videoOwnerChannelTitle || snippet.channelTitle || "";
        const artist =
          rawArtist.replace(/\s*-\s*Topic$/i, "").trim() || "Unknown Artist";

        return {
          videoId,
          title,
          artist,
          thumbnailUrl,
          addedAt: snippet.publishedAt || null,
          position: snippet.position ?? 0,
          url:
            "https://music.youtube.com/watch?v=" +
            encodeURIComponent(videoId) +
            "&list=" +
            encodeURIComponent(playlistId),
        };
      })
      .filter(Boolean)
      .sort((a, b) => {
        const tA = a.addedAt ? Date.parse(a.addedAt) : 0;
        const tB = b.addedAt ? Date.parse(b.addedAt) : 0;
        if (tB !== tA) return tB - tA;
        return b.position - a.position;
      })
      .slice(0, 12);

    return {
      status: "live",
      configured: true,
      source: "youtube_playlist",
      playlist: {
        id: playlistId,
        title: playlistMeta?.snippet?.title || "YouTube Music Rotation",
        owner: playlistMeta?.snippet?.channelTitle || null,
        itemCount:
          playlistMeta?.contentDetails?.itemCount ??
          firstPageMetaTotal ??
          tracks.length,
        url:
          "https://music.youtube.com/playlist?list=" +
          encodeURIComponent(playlistId),
      },
      tracks,
    };
  } catch (err) {
    return {
      status: "error",
      configured: true,
      source: "youtube_playlist",
      playlist: null,
      tracks: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

async function fetchSteamGaming(steamId, apiKey) {
  if (!steamId || !apiKey) {
    return {
      status: "setup_required",
      configured: false,
      steamId: steamId || null,
      profile: null,
      currentGame: null,
      recentGames: [],
    };
  }

  try {
    const [summaryRes, recentRes] = await Promise.allSettled([
      fetchJson(
        "https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=" +
          encodeURIComponent(apiKey) +
          "&steamids=" +
          encodeURIComponent(steamId),
        { headers: { "User-Agent": USER_AGENT } }
      ),
      fetchJson(
        "https://api.steampowered.com/IPlayerService/GetRecentlyPlayedGames/v1/?key=" +
          encodeURIComponent(apiKey) +
          "&steamid=" +
          encodeURIComponent(steamId) +
          "&count=6",
        { headers: { "User-Agent": USER_AGENT } }
      ),
    ]);

    const player =
      summaryRes.status === "fulfilled"
        ? summaryRes.value?.response?.players?.[0] || null
        : null;

    let rawGames =
      recentRes.status === "fulfilled"
        ? recentRes.value?.response?.games || []
        : [];
    let isTopOwnedFallback = false;

    if (rawGames.length === 0) {
      const ownedJson = await fetchJson(
        "https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?key=" +
          encodeURIComponent(apiKey) +
          "&steamid=" +
          encodeURIComponent(steamId) +
          "&include_appinfo=1&include_played_free_games=1",
        { headers: { "User-Agent": USER_AGENT } }
      ).catch(() => null);

      const ownedGames = ownedJson?.response?.games || [];
      if (ownedGames.length > 0) {
        rawGames = ownedGames
          .filter((g) => (g.playtime_forever || 0) > 0)
          .sort((a, b) => (b.playtime_forever || 0) - (a.playtime_forever || 0))
          .slice(0, 6);
        isTopOwnedFallback = true;
      }
    }

    const recentGames = rawGames.slice(0, 6).map((g) => ({
      appid: g.appid,
      name: g.name,
      playtime2WeeksHours: Number(((g.playtime_2weeks || 0) / 60).toFixed(1)),
      playtimeTotalHours: Number(((g.playtime_forever || 0) / 60).toFixed(1)),
      headerUrl:
        "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/" +
        g.appid +
        "/header.jpg",
      storeUrl: "https://store.steampowered.com/app/" + g.appid,
    }));

    const currentGame = player?.gameextrainfo
      ? {
          appid: player.gameid || null,
          name: player.gameextrainfo,
          headerUrl: player.gameid
            ? "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/" +
              player.gameid +
              "/header.jpg"
            : null,
          storeUrl: player.gameid
            ? "https://store.steampowered.com/app/" + player.gameid
            : null,
        }
      : null;

    const privacyRestricted =
      Boolean(player) &&
      player.communityvisibilitystate !== 3 &&
      recentGames.length === 0;

    return {
      status: "live",
      configured: true,
      steamId,
      privacyRestricted,
      isTopOwnedFallback,
      profile: player
        ? {
            personaName: player.personaname,
            avatarUrl: player.avatarmedium || player.avatar,
            profileUrl: player.profileurl,
            personaState: player.personastate ?? 0,
          }
        : null,
      currentGame,
      recentGames,
    };
  } catch (err) {
    return {
      status: "error",
      configured: true,
      steamId,
      profile: null,
      currentGame: null,
      recentGames: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

async function handleNowFeed(request, env, ctx, corsHeaders) {
  const url = new URL(request.url);
  const wantsRefresh = url.searchParams.get("refresh") === "1";

  const discordUserId = (env.DISCORD_USER_ID || "486492676619894784").trim();
  const steamId = (env.STEAM_ID || "").trim();
  const steamKey = (env.STEAM_API_KEY || "").trim();
  const youtubePlaylistId = (env.YOUTUBE_PLAYLIST_ID || "").trim();
  const youtubeApiKey = (env.YOUTUBE_API_KEY || "").trim();

  const configSig = [
    discordUserId,
    steamId,
    Boolean(steamKey),
    youtubePlaylistId,
    Boolean(youtubeApiKey),
  ].join("|");

  const cached = env.PLAYGROUND_KV
    ? await env.PLAYGROUND_KV.get(NOW_CACHE_KEY, "json")
    : null;

  const now = Date.now();
  const cacheAgeMs = cached?.cachedAt ? now - cached.cachedAt : Infinity;
  const cacheMatchesConfig = cached ? cached.configSig === configSig : false;

  if (wantsRefresh && env.PLAYGROUND_KV) {
    const lock = await env.PLAYGROUND_KV.get(NOW_REFRESH_LOCK_KEY, "json");
    if (lock?.until && lock.until > now && cached?.payload && cacheMatchesConfig) {
      const cooldownSeconds = Math.max(
        1,
        Math.ceil((lock.until - now) / 1000)
      );
      return jsonResponse(
        {
          ...cached.payload,
          meta: {
            ...cached.payload.meta,
            cache: "cooldown",
            ageSeconds: Math.floor(cacheAgeMs / 1000),
            refreshBlocked: true,
            cooldownSeconds,
          },
        },
        200,
        {
          ...corsHeaders,
          "Cache-Control": "no-store",
        }
      );
    }

    ctx.waitUntil(
      env.PLAYGROUND_KV.put(
        NOW_REFRESH_LOCK_KEY,
        JSON.stringify({ until: now + NOW_REFRESH_COOLDOWN_MS }),
        { expirationTtl: 60 }
      )
    );
  } else if (cached?.payload && cacheMatchesConfig && cacheAgeMs < NOW_FRESH_TTL_MS) {
    return jsonResponse(
      {
        ...cached.payload,
        meta: {
          ...cached.payload.meta,
          cache: "hit",
          ageSeconds: Math.floor(cacheAgeMs / 1000),
        },
      },
      200,
      {
        ...corsHeaders,
        "Cache-Control": "public, max-age=20",
      }
    );
  }

  try {
    const [discord, music, steam] = await Promise.all([
      fetchDiscordPresence(discordUserId),
      fetchYouTubePlaylist(youtubePlaylistId, youtubeApiKey),
      fetchSteamGaming(steamId, steamKey),
    ]);

    const payload = {
      discord,
      music,
      steam,
      meta: {
        fetchedAt: new Date().toISOString(),
        cache: "miss",
        ageSeconds: 0,
      },
    };

    if (env.PLAYGROUND_KV) {
      ctx.waitUntil(
        env.PLAYGROUND_KV.put(
          NOW_CACHE_KEY,
          JSON.stringify({
            cachedAt: now,
            configSig,
            payload,
          }),
          { expirationTtl: KV_TTL_SECONDS }
        )
      );
    }

    return jsonResponse(payload, 200, {
      ...corsHeaders,
      "Cache-Control": wantsRefresh ? "no-store" : "public, max-age=20",
    });
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error(
      JSON.stringify({
        event: "now_feed_error",
        error: errMsg,
      })
    );

    if (cached?.payload) {
      return jsonResponse(
        {
          ...cached.payload,
          meta: {
            ...cached.payload.meta,
            cache: "stale-fallback",
            stale: true,
            ageSeconds: Math.floor(cacheAgeMs / 1000),
            warning: errMsg,
          },
        },
        200,
        {
          ...corsHeaders,
          "Cache-Control": "no-store",
        }
      );
    }

    return jsonResponse(
      { error: "Unable to load Now Feed right now.", detail: errMsg },
      502,
      corsHeaders
    );
  }
}

function timeStrToMinutes(hhmm) {
  const parts = String(hhmm || "").split(":");
  if (parts.length !== 2) return null;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

function minutesToTimeStr(mins) {
  const h = String(Math.floor(mins / 60)).padStart(2, "0");
  const m = String(mins % 60).padStart(2, "0");
  return h + ":" + m;
}

function computeWibFreeSlots(busySlots) {
  const workStart = 7 * 60;
  const workEnd = 21 * 60;
  const normalizedBusy = (Array.isArray(busySlots) ? busySlots : [])
    .map((s) => ({
      start: Math.max(workStart, timeStrToMinutes(s.start) ?? workStart),
      end: Math.min(workEnd, timeStrToMinutes(s.end) ?? workStart),
    }))
    .filter((s) => s.end > s.start)
    .sort((a, b) => a.start - b.start);

  const free = [];
  let cursor = workStart;
  for (const slot of normalizedBusy) {
    if (slot.start > cursor) {
      free.push(minutesToTimeStr(cursor) + "-" + minutesToTimeStr(slot.start));
    }
    if (slot.end > cursor) {
      cursor = slot.end;
    }
  }
  if (cursor < workEnd) {
    free.push(minutesToTimeStr(cursor) + "-" + minutesToTimeStr(workEnd));
  }
  return free;
}

function getWibDateStrings() {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const timeFmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const todayStr = fmt.format(now);
  const tomorrowStr = fmt.format(new Date(now.getTime() + 24 * 60 * 60 * 1000));
  return {
    todayStr,
    tomorrowStr,
    currentWibTime: timeFmt.format(now),
  };
}

async function fetchCalendarSummaryForDay(dateStr, env) {
  const kv = env.PLAYGROUND_KV;
  const cacheKey = "ai:cal:" + dateStr;
  if (kv) {
    const cached = await kv.get(cacheKey, "json").catch(() => null);
    if (cached && cached.summary) {
      return cached;
    }
  }

  try {
    const queryPath = "/api/calendar/availability?date=" + encodeURIComponent(dateStr);
    const res = env.CALENDAR_SERVICE
      ? await env.CALENDAR_SERVICE.fetch("https://calendar.internal" + queryPath, {
          headers: { "User-Agent": USER_AGENT },
          signal: AbortSignal.timeout(5000),
        })
      : await fetch(CALENDAR_AVAILABILITY_URL + "?date=" + encodeURIComponent(dateStr), {
          headers: { "User-Agent": USER_AGENT },
          signal: AbortSignal.timeout(5000),
        });
    if (!res.ok) return null;
    const json = await res.json();
    const busy = Array.isArray(json?.busySlots) ? json.busySlots : [];
    const free = computeWibFreeSlots(busy);
    const busyText =
      busy.length > 0
        ? busy.map((s) => s.start + "-" + s.end).join(", ")
        : "none";
    const freeText = free.length > 0 ? free.join(", ") : "fully booked";
    const summary =
      dateStr +
      " (live=" +
      Boolean(json?.live) +
      "): free WIB slots [" +
      freeText +
      "], busy slots [" +
      busyText +
      "]";
    const record = { summary, live: Boolean(json?.live) };
    if (kv) {
      await kv.put(cacheKey, JSON.stringify(record), { expirationTtl: 120 });
    }
    return record;
  } catch {
    return null;
  }
}

async function buildLivePortfolioContext(env) {
  const { todayStr, tomorrowStr, currentWibTime } = getWibDateStrings();
  const lines = [
    "Current WIB time (Asia/Jakarta): " + todayStr + " " + currentWibTime,
  ];
  const sources = {
    staticProfile: true,
    githubKv: false,
    nowKv: false,
    calendarLive: false,
  };

  const [ghCached, nowCached, calToday, calTomorrow] = await Promise.all([
    env.PLAYGROUND_KV
      ? env.PLAYGROUND_KV.get(CACHE_KEY, "json").catch(() => null)
      : null,
    env.PLAYGROUND_KV
      ? env.PLAYGROUND_KV.get(NOW_CACHE_KEY, "json").catch(() => null)
      : null,
    fetchCalendarSummaryForDay(todayStr, env),
    fetchCalendarSummaryForDay(tomorrowStr, env),
  ]);

  const ghData = ghCached?.payload || null;
  if (ghData?.summary) {
    sources.githubKv = true;
    lines.push(
      "Live GitHub summary: " +
        ghData.summary.totalContributions +
        " contributions in the last year, " +
        ghData.summary.totalCommits +
        " commits, " +
        ghData.summary.publicRepos +
        " public non-fork repos."
    );
    if (Array.isArray(ghData.repos) && ghData.repos.length > 0) {
      const repoSummaries = ghData.repos
        .slice(0, 5)
        .map(
          (r) =>
            r.name +
            " (" +
            (r.language?.name || "misc") +
            ", pushed " +
            (r.pushedAt ? r.pushedAt.slice(0, 10) : "recently") +
            ")"
        )
        .join("; ");
      lines.push("Recent active GitHub repos: " + repoSummaries);
    }
  }

  const nowData = nowCached?.payload || null;
  if (nowData) {
    sources.nowKv = true;
    if (nowData.discord?.status === "live") {
      const acts = (nowData.discord.activities || [])
        .map((a) => a.name + (a.details ? " - " + a.details : ""))
        .join(", ");
      lines.push(
        "Live Discord status (" +
          (nowData.discord.username || "mharisputras") +
          "): " +
          nowData.discord.discordStatus +
          (nowData.discord.customStatus
            ? ' ("' + nowData.discord.customStatus + '")'
            : "") +
          (acts ? " | Active apps: " + acts : "")
      );
    }
    if (
      nowData.music?.status === "live" &&
      Array.isArray(nowData.music.tracks) &&
      nowData.music.tracks.length > 0
    ) {
      const topSongs = nowData.music.tracks
        .slice(0, 4)
        .map((t) => '"' + t.title + '" by ' + t.artist)
        .join(", ");
      lines.push(
        'Live YouTube Music rotation playlist "' +
          (nowData.music.playlist?.title || "Jack of All Trades") +
          '" (' +
          (nowData.music.playlist?.itemCount ?? nowData.music.tracks.length) +
          " tracks): newest additions are " +
          topSongs
      );
    }
  }

  const calSummaries = [calToday?.summary, calTomorrow?.summary].filter(Boolean);
  if (calSummaries.length > 0) {
    sources.calendarLive = Boolean(calToday?.live || calTomorrow?.live);
    lines.push("Live Google Calendar availability:");
    for (const s of calSummaries) {
      lines.push("- " + s);
    }
  }

  return {
    liveText: lines.join("\n"),
    sources,
  };
}

async function handleAskHaris(request, env, ctx, corsHeaders) {
  if (!env.AI) {
    return jsonResponse(
      { error: "Cloudflare Workers AI binding (AI) is not configured." },
      503,
      corsHeaders
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON payload." }, 400, corsHeaders);
  }

  const question = String(body?.question || "")
    .replace(/\s+/g, " ")
    .trim();

  if (!question || question.length > 500) {
    return jsonResponse(
      { error: "Question is required (max 500 characters)." },
      400,
      corsHeaders
    );
  }

  const clientIp =
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-real-ip") ||
    "unknown-ip";

  const now = Date.now();
  const { todayStr } = getWibDateStrings();
  let ipRlKey = null;
  let ipRlRecord = null;
  let dailyKey = "ai:daily:" + todayStr;
  let dailyCount = 0;

  if (env.PLAYGROUND_KV) {
    const ipHash = await sha256Hex(clientIp);
    ipRlKey = "ai:rl:" + ipHash;
    const [rlVal, dailyVal] = await Promise.all([
      env.PLAYGROUND_KV.get(ipRlKey, "json"),
      env.PLAYGROUND_KV.get(dailyKey, "json"),
    ]);
    ipRlRecord = rlVal;
    dailyCount = Number(dailyVal?.count || 0);

    if (dailyCount >= AI_DAILY_LIMIT) {
      return jsonResponse(
        {
          error:
            "Daily free AI quota cap has been reached for today. Please try again tomorrow.",
          code: "DAILY_CAP_REACHED",
        },
        429,
        corsHeaders
      );
    }

    if (
      ipRlRecord &&
      ipRlRecord.resetAt > now &&
      ipRlRecord.count >= AI_RATE_MAX
    ) {
      const waitSec = Math.max(
        1,
        Math.ceil((ipRlRecord.resetAt - now) / 1000)
      );
      return jsonResponse(
        {
          error:
            "Rate limit reached (max " +
            AI_RATE_MAX +
            " questions per 10 minutes). Try again in " +
            waitSec +
            "s.",
          code: "RATE_LIMITED",
          retryAfter: waitSec,
        },
        429,
        {
          ...corsHeaders,
          "Retry-After": String(waitSec),
        }
      );
    }
  }

  const rawHistory = Array.isArray(body?.history) ? body.history : [];
  const safeHistory = rawHistory
    .filter(
      (m) =>
        m &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.trim().length > 0
    )
    .slice(-6)
    .map((m) => ({
      role: m.role,
      content: m.content.trim().slice(0, 800),
    }));

  const [{ liveText, sources: liveSources }, knowledge] = await Promise.all([
    buildLivePortfolioContext(env),
    loadKnowledge(env),
  ]);
  const { systemPrompt, sources: projectSources } = buildPortfolioPrompt(
    knowledge,
    question,
    liveText
  );

  const messages = [
    { role: "system", content: systemPrompt },
    ...safeHistory,
    { role: "user", content: question },
  ];

  const startMs = Date.now();
  try {
    let timerId;
    const timeoutPromise = new Promise((_, reject) => {
      timerId = setTimeout(
        () => reject(new Error("Workers AI request timed out")),
        AI_TIMEOUT_MS
      );
    });

    const aiRes = await Promise.race([
      env.AI.run(AI_MODEL, {
        messages,
        max_tokens: 420,
        temperature: 0.35,
      }),
      timeoutPromise,
    ]).finally(() => clearTimeout(timerId));

    const answer = String(
      aiRes?.response ||
        aiRes?.choices?.[0]?.message?.content ||
        ""
    ).trim();

    if (!answer) {
      throw new Error("Workers AI returned an empty response.");
    }

    const durationMs = Math.max(1, Date.now() - startMs);
    const neurons = aiRes?.usage?.neurons ?? null;

    if (env.PLAYGROUND_KV && ipRlKey) {
      const nextCount =
        ipRlRecord && ipRlRecord.resetAt > now ? ipRlRecord.count + 1 : 1;
      const nextResetAt =
        ipRlRecord && ipRlRecord.resetAt > now
          ? ipRlRecord.resetAt
          : now + AI_RATE_WINDOW_SEC * 1000;
      const ttl = Math.max(60, Math.ceil((nextResetAt - now) / 1000));

      ctx.waitUntil(
        Promise.all([
          env.PLAYGROUND_KV.put(
            ipRlKey,
            JSON.stringify({ count: nextCount, resetAt: nextResetAt }),
            { expirationTtl: ttl }
          ),
          env.PLAYGROUND_KV.put(
            dailyKey,
            JSON.stringify({ count: dailyCount + 1 }),
            { expirationTtl: 86400 }
          ),
        ])
      );
    }

    return jsonResponse(
      {
        answer,
        sources: projectSources,
        meta: {
          model: AI_MODEL,
          durationMs,
          neurons:
            typeof neurons === "number"
              ? Number(neurons.toFixed(2))
              : null,
          contextSources: { ...liveSources, knowledgeProjects: projectSources.map((s) => s.id) },
          sources: projectSources,
          remainingInWindow: Math.max(
            0,
            AI_RATE_MAX -
              (ipRlRecord && ipRlRecord.resetAt > now ? ipRlRecord.count + 1 : 1)
          ),
        },
      },
      200,
      {
        ...corsHeaders,
        "Cache-Control": "no-store",
      }
    );
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error(
      JSON.stringify({
        event: "workers_ai_error",
        model: AI_MODEL,
        error: errMsg,
      })
    );
    return jsonResponse(
      {
        error: "Unable to generate a response right now.",
        detail: errMsg,
      },
      502,
      corsHeaders
    );
  }
}

async function handleJobFit(request, env, ctx, corsHeaders) {
  if (!env.AI) {
    return jsonResponse(
      { error: "Cloudflare Workers AI binding (AI) is not configured." },
      503,
      corsHeaders
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON payload." }, 400, corsHeaders);
  }

  const jd = String(body?.jd ?? body?.jobDescription ?? "")
    .replace(/\r\n/g, "\n")
    .trim();

  if (jd.length < 40) {
    return jsonResponse(
      { error: "Job description is required (min 40 characters)." },
      400,
      corsHeaders
    );
  }
  if (jd.length > JOB_FIT_MAX_CHARS) {
    return jsonResponse(
      { error: `Job description is too long (max ${JOB_FIT_MAX_CHARS} characters).` },
      400,
      corsHeaders
    );
  }

  const clientIp =
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-real-ip") ||
    "unknown-ip";
  const now = Date.now();
  const { todayStr } = getWibDateStrings();
  let ipRlKey = null;
  let ipRlRecord = null;
  let dailyKey = "jobfit:daily:" + todayStr;
  let dailyCount = 0;

  if (env.PLAYGROUND_KV) {
    const ipHash = await sha256Hex(clientIp);
    ipRlKey = "jobfit:rl:" + ipHash;
    const [rlVal, dailyVal] = await Promise.all([
      env.PLAYGROUND_KV.get(ipRlKey, "json"),
      env.PLAYGROUND_KV.get(dailyKey, "json"),
    ]);
    ipRlRecord = rlVal;
    dailyCount = Number(dailyVal?.count || 0);

    if (dailyCount >= JOB_FIT_DAILY_LIMIT) {
      return jsonResponse(
        {
          error:
            "Daily free job-fit quota cap has been reached for today. Please try again tomorrow.",
          code: "DAILY_CAP_REACHED",
        },
        429,
        corsHeaders
      );
    }

    if (
      ipRlRecord &&
      ipRlRecord.resetAt > now &&
      ipRlRecord.count >= JOB_FIT_RATE_MAX
    ) {
      const waitSec = Math.max(
        1,
        Math.ceil((ipRlRecord.resetAt - now) / 1000)
      );
      return jsonResponse(
        {
          error:
            "Job-fit rate limit reached (max " +
            JOB_FIT_RATE_MAX +
            " analyses per 10 minutes). Try again in " +
            waitSec +
            "s.",
          code: "RATE_LIMITED",
          retryAfter: waitSec,
        },
        429,
        { ...corsHeaders, "Retry-After": String(waitSec) }
      );
    }
  }

  const [{ liveText, sources: liveSources }, knowledge] = await Promise.all([
    buildLivePortfolioContext(env),
    loadKnowledge(env),
  ]);
  const { messages, analysis } = buildJobFitMessages(knowledge, jd, liveText);

  const startMs = Date.now();
  try {
    let timerId;
    const timeoutPromise = new Promise((_, reject) => {
      timerId = setTimeout(
        () => reject(new Error("Workers AI job-fit request timed out")),
        JOB_FIT_TIMEOUT_MS
      );
    });

    const aiRes = await Promise.race([
      env.AI.run(AI_MODEL, {
        messages,
        max_tokens: 520,
        temperature: 0.25,
      }),
      timeoutPromise,
    ]).finally(() => clearTimeout(timerId));

    const report = String(
      aiRes?.response || aiRes?.choices?.[0]?.message?.content || ""
    ).trim();
    if (!report) {
      throw new Error("Workers AI returned an empty job-fit response.");
    }

    const durationMs = Math.max(1, Date.now() - startMs);
    const neurons = aiRes?.usage?.neurons ?? null;

    if (env.PLAYGROUND_KV && ipRlKey) {
      const nextCount =
        ipRlRecord && ipRlRecord.resetAt > now ? ipRlRecord.count + 1 : 1;
      const nextResetAt =
        ipRlRecord && ipRlRecord.resetAt > now
          ? ipRlRecord.resetAt
          : now + JOB_FIT_RATE_WINDOW_SEC * 1000;
      const ttl = Math.max(60, Math.ceil((nextResetAt - now) / 1000));
      ctx.waitUntil(
        Promise.all([
          env.PLAYGROUND_KV.put(
            ipRlKey,
            JSON.stringify({ count: nextCount, resetAt: nextResetAt }),
            { expirationTtl: ttl }
          ),
          env.PLAYGROUND_KV.put(
            dailyKey,
            JSON.stringify({ count: dailyCount + 1 }),
            { expirationTtl: 86400 }
          ),
        ])
      );
    }

    return jsonResponse(
      {
        report,
        matchedSkills: analysis.matchedSkills,
        sources: analysis.sources,
        meta: {
          model: AI_MODEL,
          durationMs,
          neurons:
            typeof neurons === "number"
              ? Number(neurons.toFixed(2))
              : null,
          contextSources: {
            ...liveSources,
            knowledgeProjects: analysis.sources.map((s) => s.id),
          },
          sources: analysis.sources,
          remainingInWindow: Math.max(
            0,
            JOB_FIT_RATE_MAX -
              (ipRlRecord && ipRlRecord.resetAt > now ? ipRlRecord.count + 1 : 1)
          ),
        },
      },
      200,
      {
        ...corsHeaders,
        "Cache-Control": "no-store",
      }
    );
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error(
      JSON.stringify({
        event: "workers_ai_jobfit_error",
        model: AI_MODEL,
        error: errMsg,
      })
    );
    return jsonResponse(
      {
        error: "Unable to analyze the job description right now.",
        detail: errMsg,
      },
      502,
      corsHeaders
    );
  }
}

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get("Origin") || "";
    const corsHeaders = getCorsHeaders(origin);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const url = new URL(request.url);

    if (url.pathname === "/health" && request.method === "GET") {
      return jsonResponse(
        {
          ok: true,
          service: "playground-worker",
          username: env.GITHUB_USERNAME || "mhps-null",
          hasToken: Boolean(env.GITHUB_TOKEN && env.GITHUB_TOKEN.trim()),
          hasD1: Boolean(env.PLAYGROUND_DB),
          hasAI: Boolean(env.AI),
          hasTurnstile: Boolean(
            env.TURNSTILE_SECRET && env.TURNSTILE_SECRET.trim()
          ),
          discordUserId: env.DISCORD_USER_ID || "486492676619894784",
          hasSteam: Boolean(
            env.STEAM_API_KEY &&
              env.STEAM_API_KEY.trim() &&
              env.STEAM_ID &&
              env.STEAM_ID.trim()
          ),
          hasYoutubePlaylist: Boolean(
            env.YOUTUBE_API_KEY &&
              env.YOUTUBE_API_KEY.trim() &&
              env.YOUTUBE_PLAYLIST_ID &&
              env.YOUTUBE_PLAYLIST_ID.trim()
          ),
        },
        200,
        corsHeaders
      );
    }

    if (
      url.pathname === "/api/github/telemetry" &&
      request.method === "GET"
    ) {
      return handleGithubTelemetry(request, env, ctx, corsHeaders);
    }

    if (url.pathname === "/api/now" && request.method === "GET") {
      return handleNowFeed(request, env, ctx, corsHeaders);
    }

    if (url.pathname === "/api/ai/ask" && request.method === "POST") {
      return handleAskHaris(request, env, ctx, corsHeaders);
    }

    if (url.pathname === "/api/ai/job-fit" && request.method === "POST") {
      return handleJobFit(request, env, ctx, corsHeaders);
    }

    if (url.pathname === "/mcp" || url.pathname === "/mcp/") {
      return handleMcpRequest(request, env, corsHeaders);
    }

    if (url.pathname === "/api/guestbook" && request.method === "GET") {
      return handleGetGuestbook(request, env, corsHeaders);
    }

    if (url.pathname === "/api/guestbook" && request.method === "POST") {
      return handlePostGuestbook(request, env, ctx, corsHeaders);
    }

    if (
      url.pathname === "/api/guestbook/upvote" &&
      request.method === "POST"
    ) {
      return handleUpvoteGuestbook(request, env, ctx, corsHeaders);
    }

    return jsonResponse({ error: "Not Found" }, 404, corsHeaders);
  },
};
