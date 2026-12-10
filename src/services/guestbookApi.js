export const GUESTBOOK_ENDPOINT =
  "https://playground-worker.mhps-null.workers.dev/api/guestbook";
export const GUESTBOOK_UPVOTE_ENDPOINT = `${GUESTBOOK_ENDPOINT}/upvote`;

export const PRODUCTION_TURNSTILE_SITEKEY = "0x4AAAAAAGpQM5ZvzmcPYf3q";
export const DEV_TEST_TURNSTILE_SITEKEY = "1x00000000000000000000AA";

const PRODUCTION_HOSTNAMES = new Set([
  "mhps-null.vercel.app",
  "mhps.my.id",
  "www.mhps.my.id",
]);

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

export async function fetchGuestbookEntries({
  sort = "latest",
  limit = 24,
  offset = 0,
  signal,
} = {}) {
  const url = `${GUESTBOOK_ENDPOINT}?sort=${encodeURIComponent(sort)}&limit=${encodeURIComponent(limit)}&offset=${encodeURIComponent(offset)}`;
  const res = await fetch(url, { signal });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json) {
    throw new Error(json?.error || `Failed to load guestbook (${res.status})`);
  }
  return json;
}

export async function postGuestbookEntry(payload) {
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

export async function toggleGuestbookUpvote(entryId) {
  const res = await fetch(GUESTBOOK_UPVOTE_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ entryId }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    throw new Error(json?.error || `Failed to update upvote (${res.status})`);
  }
  return json;
}
