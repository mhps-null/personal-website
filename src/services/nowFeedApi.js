export const NOW_FEED_ENDPOINT =
  "https://playground-worker.mhps-null.workers.dev/api/now";

export async function fetchNowFeed({ refresh = false, signal } = {}) {
  const url = refresh ? `${NOW_FEED_ENDPOINT}?refresh=1` : NOW_FEED_ENDPOINT;
  const res = await fetch(url, { signal });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json) {
    throw new Error(json?.error || `Failed to load Now Feed (${res.status})`);
  }
  return json;
}

export function formatElapsedSince(startedAtMs, nowMs) {
  if (!startedAtMs || !nowMs) return null;
  const diffSec = Math.max(0, Math.floor((nowMs - startedAtMs) / 1000));
  const hours = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  if (hours > 0) return `${hours}h ${mins}m elapsed`;
  if (mins > 0) return `${mins}m elapsed`;
  return "just started";
}

export function createSampleNowFeed() {
  const now = Date.now();
  const min = 60 * 1000;
  const hr = 60 * min;

  return {
    discord: {
      status: "live",
      configured: true,
      userId: "486492676619894784",
      username: "mhps",
      discordStatus: "online",
      activePlatforms: {
        desktop: true,
        mobile: false,
        web: false,
      },
      customStatus: "building telemetry & workers",
      activities: [
        {
          id: "sample-vscode",
          name: "Visual Studio Code",
          type: 0,
          details: "Editing NowFeedSection.jsx",
          state: "Workspace: personal-website",
          startedAt: now - 42 * min,
        },
        {
          id: "sample-terminal",
          name: "Cloudflare Workers",
          type: 0,
          details: "playground-worker · KV edge cache",
          state: "GET /api/now",
          startedAt: now - 16 * min,
        },
      ],
      spotify: null,
    },
    music: {
      status: "live",
      configured: true,
      source: "youtube_playlist",
      playlist: {
        id: "sample-rotation",
        title: "Heavy Rotation",
        owner: "mhps-null",
        itemCount: 18,
        url: "https://music.youtube.com/",
      },
      tracks: [
        {
          videoId: "sample-1",
          title: "Digital Love",
          artist: "Daft Punk",
          thumbnailUrl: null,
          addedAt: new Date(now - 35 * min).toISOString(),
          url: "https://music.youtube.com/",
        },
        {
          videoId: "sample-2",
          title: "Everything In Its Right Place",
          artist: "Radiohead",
          thumbnailUrl: null,
          addedAt: new Date(now - 14 * hr).toISOString(),
          url: "https://music.youtube.com/",
        },
        {
          videoId: "sample-3",
          title: "Resonance",
          artist: "HOME",
          thumbnailUrl: null,
          addedAt: new Date(now - 36 * hr).toISOString(),
          url: "https://music.youtube.com/",
        },
        {
          videoId: "sample-4",
          title: "Nightcall",
          artist: "Kavinsky",
          thumbnailUrl: null,
          addedAt: new Date(now - 72 * hr).toISOString(),
          url: "https://music.youtube.com/",
        },
        {
          videoId: "sample-5",
          title: "Midnight City",
          artist: "M83",
          thumbnailUrl: null,
          addedAt: new Date(now - 120 * hr).toISOString(),
          url: "https://music.youtube.com/",
        },
      ],
    },
    steam: {
      status: "live",
      configured: true,
      steamId: "sample-preview",
      privacyRestricted: false,
      isTopOwnedFallback: false,
      profile: {
        personaName: "mhps",
        avatarUrl: null,
        profileUrl: "https://store.steampowered.com/",
        personaState: 1,
      },
      currentGame: null,
      recentGames: [
        {
          appid: 1145360,
          name: "Hades",
          playtime2WeeksHours: 6.4,
          playtimeTotalHours: 48.2,
          headerUrl:
            "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1145360/header.jpg",
          storeUrl: "https://store.steampowered.com/app/1145360",
        },
        {
          appid: 1245620,
          name: "ELDEN RING",
          playtime2WeeksHours: 4.1,
          playtimeTotalHours: 112.5,
          headerUrl:
            "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1245620/header.jpg",
          storeUrl: "https://store.steampowered.com/app/1245620",
        },
        {
          appid: 730,
          name: "Counter-Strike 2",
          playtime2WeeksHours: 2.3,
          playtimeTotalHours: 241.0,
          headerUrl:
            "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/730/header.jpg",
          storeUrl: "https://store.steampowered.com/app/730",
        },
      ],
    },
    meta: {
      fetchedAt: new Date(now).toISOString(),
      cache: "sample",
      ageSeconds: 0,
      isSample: true,
    },
  };
}
