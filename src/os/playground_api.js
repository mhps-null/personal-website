// Shared Live Cloudflare Workers API Client for Haris OS & Professional Mode
// Powers live GitHub Telemetry, D1 Guestbook (+ Turnstile + Upvotes), and Ask Haris AI.

export const PLAYGROUND_WORKER_BASE = "https://playground-worker.mhps-null.workers.dev";
export const GITHUB_TELEMETRY_ENDPOINT = `${PLAYGROUND_WORKER_BASE}/api/github/telemetry`;
export const ASK_HARIS_ENDPOINT = `${PLAYGROUND_WORKER_BASE}/api/ai/ask`;
export const JOB_FIT_ENDPOINT = `${PLAYGROUND_WORKER_BASE}/api/ai/job-fit`;
export const GUESTBOOK_ENDPOINT = `${PLAYGROUND_WORKER_BASE}/api/guestbook`;
export const GUESTBOOK_UPVOTE_ENDPOINT = `${GUESTBOOK_ENDPOINT}/upvote`;

const PRODUCTION_TURNSTILE_SITEKEY = "0x4AAAAAAGpQM5ZvzmcPYf3q";
const DEV_TEST_TURNSTILE_SITEKEY = "1x00000000000000000000AA";
const PRODUCTION_HOSTNAMES = new Set([
  "mhps-null.vercel.app",
  "mhps.my.id",
  "www.mhps.my.id",
]);

const VOTED_STORAGE_KEY = "guestbook_voted_ids";

let telemetryCache = null;
let telemetryFetchedAt = 0;
let telemetryInFlight = null;
let turnstileScriptPromise = null;

export function isProductionTurnstileHost() {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname.toLowerCase();
  return PRODUCTION_HOSTNAMES.has(host) || host.endsWith(".mhps.my.id");
}

export function getActiveTurnstileSitekey() {
  return isProductionTurnstileHost()
    ? PRODUCTION_TURNSTILE_SITEKEY
    : DEV_TEST_TURNSTILE_SITEKEY;
}

export async function fetchGithubTelemetry({ force = false } = {}) {
  if (!force && telemetryCache && Date.now() - telemetryFetchedAt < 120000) {
    return telemetryCache;
  }
  if (!force && telemetryInFlight) return telemetryInFlight;

  const url = force ? `${GITHUB_TELEMETRY_ENDPOINT}?refresh=1` : GITHUB_TELEMETRY_ENDPOINT;
  telemetryInFlight = fetch(url, { headers: { Accept: "application/json" } })
    .then(async (res) => {
      if (!res.ok) throw new Error(`GitHub telemetry failed (${res.status})`);
      const json = await res.json();
      telemetryCache = json;
      telemetryFetchedAt = Date.now();
      return json;
    })
    .finally(() => {
      telemetryInFlight = null;
    });

  return telemetryInFlight;
}

export async function askHarisLive(question, history = []) {
  const res = await fetch(ASK_HARIS_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      question,
      history: history.slice(-6),
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.answer) {
    throw new Error(data.error || `Workers AI request failed (${res.status})`);
  }
  return data;
}

export async function analyzeJobFitLive(jobDescription) {
  const res = await fetch(JOB_FIT_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ jd: jobDescription }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.report) {
    throw new Error(data.error || `Job-fit request failed (${res.status})`);
  }
  return data;
}

// Safely render a small Markdown subset (bold, inline code, safe links, line breaks).
export function formatRichText(text = "") {
  const escaped = String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
  return escaped
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(
      /\[([^\]]+)\]\(((?:https?:\/\/|mailto:)[^\s)]+|\/[^\s)]*)\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
    )
    .replace(/^(\s*)[-*]\s+(.+)$/gm, "$1• $2")
    .replace(/\n/g, "<br>");
}

export function readLocalVotedSet() {
  try {
    const raw = localStorage.getItem(VOTED_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

export function writeLocalVotedSet(set) {
  try {
    localStorage.setItem(VOTED_STORAGE_KEY, JSON.stringify(Array.from(set)));
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchGuestbookLive({ sort = "latest", limit = 24, offset = 0 } = {}) {
  const url = `${GUESTBOOK_ENDPOINT}?sort=${encodeURIComponent(sort)}&limit=${encodeURIComponent(limit)}&offset=${encodeURIComponent(offset)}`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json) {
    throw new Error(json?.error || `Failed to load guestbook (${res.status})`);
  }
  const votedSet = readLocalVotedSet();
  const entries = (json.entries || []).map((e) => ({
    ...e,
    upvotes: e.upvotes ?? 0,
    voted: Boolean(e.voted || votedSet.has(e.id)),
  }));
  return { ...json, entries };
}

export async function postGuestbookLive(payload) {
  const res = await fetch(GUESTBOOK_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    throw new Error(json?.error || `Failed to submit note (${res.status})`);
  }
  return json;
}

export async function toggleGuestbookUpvoteLive(entryId) {
  const res = await fetch(GUESTBOOK_UPVOTE_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ entryId }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    throw new Error(json?.error || `Failed to update upvote (${res.status})`);
  }
  const votedSet = readLocalVotedSet();
  if (json.voted) votedSet.add(entryId);
  else votedSet.delete(entryId);
  writeLocalVotedSet(votedSet);
  return json;
}

export function loadTurnstileScript() {
  if (typeof window === "undefined") return Promise.reject(new Error("No window"));
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (turnstileScriptPromise) return turnstileScriptPromise;

  turnstileScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-cf-turnstile="1"]');
    if (existing) {
      existing.addEventListener("load", () => resolve(window.turnstile));
      existing.addEventListener("error", () => reject(new Error("Turnstile failed to load")));
      return;
    }
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    script.dataset.cfTurnstile = "1";
    script.onload = () => resolve(window.turnstile);
    script.onerror = () => reject(new Error("Turnstile failed to load"));
    document.head.appendChild(script);
  });

  return turnstileScriptPromise;
}

export async function mountTurnstile(containerEl, { theme = "auto", onToken } = {}) {
  if (!containerEl) return null;
  try {
    const ts = await loadTurnstileScript();
    if (!ts || !containerEl.isConnected) return null;
    containerEl.innerHTML = "";
    const widgetId = ts.render(containerEl, {
      sitekey: getActiveTurnstileSitekey(),
      theme,
      size: "compact",
      callback: (token) => onToken?.(token),
      "expired-callback": () => onToken?.(""),
      "error-callback": () => onToken?.(""),
    });
    return {
      reset() {
        try {
          ts.reset(widgetId);
        } catch {
          // Ignore reset errors
        }
        onToken?.("");
      },
      remove() {
        try {
          ts.remove(widgetId);
        } catch {
          // Ignore remove errors
        }
      },
    };
  } catch {
    return null;
  }
}

export function formatRelativeAge(iso) {
  if (!iso) return "";
  const diffMs = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diffMs)) return "";
  const sec = Math.max(0, Math.floor(diffMs / 1000));
  if (sec < 60) return "just now";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.floor(hr / 24);
  if (days < 30) return `${days}d ago`;
  const mo = Math.floor(days / 30);
  return mo < 12 ? `${mo}mo ago` : `${Math.floor(mo / 12)}y ago`;
}
