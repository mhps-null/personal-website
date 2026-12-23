// Haris OS & Professional Mode — Live Now Feed (Discord Lanyard + YouTube Music + Steam)
// Faithful vanilla-JS port of Haris's production NowFeedSection.jsx + nowFeedApi.js:
// - GET https://playground-worker.mhps-null.workers.dev/api/now (?refresh=1 with 15s cooldown)
// - Auto-polls every 45s while tab is visible + live elapsed session clock
// - 3 live telemetry sections: Discord Presence (Lanyard), Listening (YT Music Public Playlist),
//   and Gaming (Steam Web API live in-game banner + 2-week & lifetime playtime cards)
// - Sample preview toggle, error retry, graceful image fallbacks, and strict in-place DOM updates.

export const NOW_FEED_ENDPOINT =
  "https://playground-worker.mhps-null.workers.dev/api/now";

const AUTO_POLL_MS = 45 * 1000;

const DISCORD_STATUS_MAP = {
  online: { label: "Online", cls: "is-online" },
  idle: { label: "Idle", cls: "is-idle" },
  dnd: { label: "Do Not Disturb", cls: "is-dnd" },
  offline: { label: "Offline", cls: "is-offline" },
};

const SVG_EXT = `<svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 2h6v6M10 2L3 9"/></svg>`;
const SVG_NOTE = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M9 18V6l11-2v12"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>`;

function esc(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function formatRelativeTime(isoDate) {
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

function formatWibDateTime(isoDate) {
  if (!isoDate) return "";
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return "";
  try {
    return (
      new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Jakarta",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(d) + " WIB"
    );
  } catch {
    return d.toISOString();
  }
}

function formatElapsedSince(startedAtMs, nowMs) {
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
      username: "mharisputras",
      discordStatus: "online",
      activePlatforms: { desktop: true, mobile: false, web: false },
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
        id: "PLaxzD1eD5ML0MyJXopc0X1RtabJ5TwcyJ",
        title: "Jack of All Trades",
        owner: "M Haris Putra S",
        itemCount: 150,
        url: "https://music.youtube.com/playlist?list=PLaxzD1eD5ML0MyJXopc0X1RtabJ5TwcyJ",
      },
      tracks: [
        {
          videoId: "uAYUfGWD9SM",
          title: "The Man Who Can't Be Moved",
          artist: "The Script",
          thumbnailUrl: "https://i.ytimg.com/vi/uAYUfGWD9SM/hqdefault.jpg",
          addedAt: new Date(now - 35 * min).toISOString(),
          url: "https://music.youtube.com/watch?v=uAYUfGWD9SM&list=PLaxzD1eD5ML0MyJXopc0X1RtabJ5TwcyJ",
        },
        {
          videoId: "ogJ7SSYq-i8",
          title: "As the World Caves In",
          artist: "Matt Maltese",
          thumbnailUrl: "https://i.ytimg.com/vi/ogJ7SSYq-i8/hqdefault.jpg",
          addedAt: new Date(now - 14 * hr).toISOString(),
          url: "https://music.youtube.com/watch?v=ogJ7SSYq-i8&list=PLaxzD1eD5ML0MyJXopc0X1RtabJ5TwcyJ",
        },
        {
          videoId: "MODbh7nKWmQ",
          title: "Sedia Aku Sebelum Hujan",
          artist: "Idgitaf",
          thumbnailUrl: "https://i.ytimg.com/vi/MODbh7nKWmQ/hqdefault.jpg",
          addedAt: new Date(now - 36 * hr).toISOString(),
          url: "https://music.youtube.com/watch?v=MODbh7nKWmQ&list=PLaxzD1eD5ML0MyJXopc0X1RtabJ5TwcyJ",
        },
        {
          videoId: "mGUjVbsYG6E",
          title: "No. 1 Party Anthem",
          artist: "Arctic Monkeys",
          thumbnailUrl: "https://i.ytimg.com/vi/mGUjVbsYG6E/hqdefault.jpg",
          addedAt: new Date(now - 72 * hr).toISOString(),
          url: "https://music.youtube.com/watch?v=mGUjVbsYG6E&list=PLaxzD1eD5ML0MyJXopc0X1RtabJ5TwcyJ",
        },
        {
          videoId: "DttWpRemVfU",
          title: "unravel",
          artist: "Ado",
          thumbnailUrl: "https://i.ytimg.com/vi/DttWpRemVfU/hqdefault.jpg",
          addedAt: new Date(now - 120 * hr).toISOString(),
          url: "https://music.youtube.com/watch?v=DttWpRemVfU&list=PLaxzD1eD5ML0MyJXopc0X1RtabJ5TwcyJ",
        },
      ],
    },
    steam: {
      status: "live",
      configured: true,
      steamId: "76561198876763315",
      privacyRestricted: false,
      isTopOwnedFallback: false,
      profile: {
        personaName: "null67",
        avatarUrl: null,
        profileUrl: "https://steamcommunity.com/id/mhps-null/",
        personaState: 1,
      },
      currentGame: {
        appid: "1973530",
        name: "Limbus Company",
        headerUrl:
          "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1973530/header.jpg",
        storeUrl: "https://store.steampowered.com/app/1973530",
      },
      recentGames: [
        {
          appid: 1973530,
          name: "Limbus Company",
          playtime2WeeksHours: 18.7,
          playtimeTotalHours: 196.9,
          headerUrl:
            "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1973530/header.jpg",
          storeUrl: "https://store.steampowered.com/app/1973530",
        },
        {
          appid: 730,
          name: "Counter-Strike 2",
          playtime2WeeksHours: 0.5,
          playtimeTotalHours: 727.4,
          headerUrl:
            "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/730/header.jpg",
          storeUrl: "https://store.steampowered.com/app/730",
        },
        {
          appid: 365670,
          name: "Blender",
          playtime2WeeksHours: 0,
          playtimeTotalHours: 2.8,
          headerUrl:
            "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/365670/header.jpg",
          storeUrl: "https://store.steampowered.com/app/365670",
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

function renderSourceBadge(status) {
  if (status === "live") {
    return `<span class="nf-src-badge is-live"><i class="nf-dot" aria-hidden="true"></i>live</span>`;
  }
  if (status === "error") {
    return `<span class="nf-src-badge is-err"><i class="nf-dot" aria-hidden="true"></i>error</span>`;
  }
  return `<span class="nf-src-badge is-setup"><i class="nf-dot" aria-hidden="true"></i>setup required</span>`;
}

function renderMusicThumb(src, alt, sizeCls = "is-md") {
  if (!src) {
    return `<div class="nf-music-ph ${sizeCls}" aria-hidden="true">${SVG_NOTE}</div>`;
  }
  return `
    <div class="nf-thumb-wrap ${sizeCls}">
      <img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" class="nf-thumb-img" data-nf-img />
      <div class="nf-music-ph ${sizeCls} nf-img-fallback" aria-hidden="true" hidden>${SVG_NOTE}</div>
    </div>
  `;
}

function renderGameHeader(src, title) {
  if (!src) {
    return `<div class="nf-game-ph"><span>${esc(title)}</span></div>`;
  }
  return `
    <div class="nf-game-media">
      <img src="${esc(src)}" alt="${esc(title)}" loading="lazy" class="nf-game-img" data-nf-img />
      <div class="nf-game-ph nf-img-fallback" hidden><span>${esc(title)}</span></div>
    </div>
  `;
}

// Keep a short in-memory cache so switching tabs inside Playground / Pro Mode feels instant
let memoryCache = { data: null, fetchedAt: 0 };

/**
 * Mounts Haris's live 3-source Now Feed (Discord Lanyard, YouTube Music Playlist, Steam Gaming)
 * inside `root`. Supports `variant: "os"` and `variant: "pro"`.
 */
export function mountNowFeedWidget(root, { variant = "os", audio = null } = {}) {
  const sampleFeed = createSampleNowFeed();
  const state = {
    liveData: memoryCache.data,
    status: memoryCache.data ? "ready" : "loading", // loading | ready | error
    error: null,
    isRefreshing: false,
    cooldownSeconds: 0,
    previewSample: false,
    showAllTracks: false,
    nowMs: Date.now(),
    abortCtrl: null,
    destroyed: false,
  };

  let cooldownTimer = null;
  let pollTimer = null;
  let elapsedTimer = null;

  const playSfx = (name) => {
    try { audio?.playSfx?.(name); } catch {}
  };

  // Static scaffold mounted ONCE — all updates happen in-place!
  root.innerHTML = `
    <div class="nf-widget is-${variant}" data-nf-root>
      <div class="nf-control-bar">
        <div class="nf-control-status">
          <span class="nf-status-main" data-nf-status-main>
            <i class="nf-dot" data-nf-main-dot aria-hidden="true"></i>
            <span data-nf-main-text>querying worker…</span>
          </span>
          <span class="nf-status-meta" data-nf-status-meta></span>
        </div>
        <div class="nf-control-actions">
          <button type="button" class="nf-ctrl-btn" data-nf-toggle-sample>Toggle Sample</button>
          <button type="button" class="nf-ctrl-btn" data-nf-sync>Sync now</button>
        </div>
      </div>

      <div class="nf-error-bar" data-nf-error role="alert" hidden>
        <span data-nf-error-text></span>
        <button type="button" class="nf-inline-link" data-nf-retry>Retry</button>
      </div>

      <div class="nf-sections" data-nf-sections></div>
    </div>
  `;

  const mainDotEl = root.querySelector("[data-nf-main-dot]");
  const mainTextEl = root.querySelector("[data-nf-main-text]");
  const metaTextEl = root.querySelector("[data-nf-status-meta]");
  const toggleSampleBtn = root.querySelector("[data-nf-toggle-sample]");
  const syncBtn = root.querySelector("[data-nf-sync]");
  const errBarEl = root.querySelector("[data-nf-error]");
  const errTextEl = root.querySelector("[data-nf-error-text]");
  const retryBtn = root.querySelector("[data-nf-retry]");
  const sectionsEl = root.querySelector("[data-nf-sections]");

  function startCooldown(seconds) {
    state.cooldownSeconds = Math.max(0, Math.ceil(seconds));
    if (cooldownTimer) clearInterval(cooldownTimer);
    if (state.cooldownSeconds <= 0) {
      syncControls();
      return;
    }
    syncControls();
    cooldownTimer = window.setInterval(() => {
      if (state.destroyed) return;
      state.cooldownSeconds = Math.max(0, state.cooldownSeconds - 1);
      if (state.cooldownSeconds <= 0) {
        clearInterval(cooldownTimer);
        cooldownTimer = null;
      }
      syncControls();
    }, 1000);
  }

  function syncControls() {
    const activeData = state.previewSample ? sampleFeed : state.liveData;
    const sources = [activeData?.discord, activeData?.music, activeData?.steam];
    const connectedCount = sources.filter((s) => s?.status === "live").length;
    const hasSetup = !state.previewSample && sources.some((s) => s?.status === "setup_required");
    const meta = activeData?.meta || {};

    if (state.previewSample) {
      mainDotEl.className = "nf-dot is-amber";
      mainTextEl.textContent = "sample preview mode";
      metaTextEl.textContent = "illustrative payload — toggle back for live worker";
      metaTextEl.removeAttribute("title");
    } else if (state.status === "loading" && !activeData) {
      mainDotEl.className = "nf-dot is-pulse";
      mainTextEl.textContent = "querying worker…";
      metaTextEl.textContent = "playground-worker · /api/now";
      metaTextEl.removeAttribute("title");
    } else {
      mainDotEl.className = connectedCount > 0 ? "nf-dot is-live" : "nf-dot is-amber";
      mainTextEl.textContent = `${connectedCount}/3 sources live`;
      if (meta.fetchedAt) {
        const cacheLbl =
          meta.cache === "hit"
            ? "kv cache"
            : meta.cache === "cooldown"
              ? "cooldown cache"
              : "fresh sync";
        metaTextEl.textContent = `${cacheLbl} · updated ${formatRelativeTime(meta.fetchedAt)}`;
        metaTextEl.title = formatWibDateTime(meta.fetchedAt);
      } else {
        metaTextEl.textContent = "";
      }
    }

    toggleSampleBtn.classList.toggle("is-active", state.previewSample);
    toggleSampleBtn.textContent = state.previewSample
      ? "Show Live State"
      : hasSetup
        ? "Preview Sample"
        : "Toggle Sample";

    syncBtn.hidden = state.previewSample;
    syncBtn.disabled = state.isRefreshing || state.cooldownSeconds > 0;
    syncBtn.textContent = state.isRefreshing
      ? "Syncing…"
      : state.cooldownSeconds > 0
        ? `Sync (${state.cooldownSeconds}s)`
        : "Sync now";

    if (state.error && !state.previewSample) {
      errBarEl.hidden = false;
      errTextEl.textContent = `Unable to reach /api/now: ${state.error}`;
    } else {
      errBarEl.hidden = true;
    }
  }

  function renderDiscordSection(discord) {
    if (state.status === "loading" && !discord) {
      return `<div class="nf-skeleton nf-skel-sm"></div>`;
    }
    if (discord?.status === "live") {
      const ds = DISCORD_STATUS_MAP[discord.discordStatus] || DISCORD_STATUS_MAP.offline;
      const platforms = discord.activePlatforms
        ? Object.entries(discord.activePlatforms)
            .filter(([, on]) => on)
            .map(([name]) => name)
        : [];
      const activities = Array.isArray(discord.activities) ? discord.activities : [];

      return `
        <div class="nf-card nf-discord-card">
          <div class="nf-discord-top">
            <div class="nf-discord-user">
              <i class="nf-status-dot ${ds.cls}" aria-hidden="true"></i>
              <strong>${esc(discord.username || "Discord")}</strong>
              <span class="nf-muted-mono">· ${esc(ds.label)}</span>
            </div>
            ${platforms.length ? `
              <div class="nf-platforms">
                ${platforms.map((p) => `<span class="nf-plat-pill">${esc(p)}</span>`).join("")}
              </div>
            ` : ""}
          </div>

          ${discord.customStatus ? `<blockquote class="nf-quote">“${esc(discord.customStatus)}”</blockquote>` : ""}

          ${activities.length ? `
            <div class="nf-activity-grid">
              ${activities.map((act) => {
                const elapsed = formatElapsedSince(act.startedAt, state.nowMs);
                return `
                  <div class="nf-act-item">
                    <div class="nf-act-head">
                      <strong>${esc(act.name)}</strong>
                      ${elapsed ? `<span class="nf-elapsed" data-nf-started="${act.startedAt || ""}">${esc(elapsed)}</span>` : ""}
                    </div>
                    ${act.details ? `<div class="nf-act-detail">${esc(act.details)}</div>` : ""}
                    ${act.state ? `<div class="nf-act-state">${esc(act.state)}</div>` : ""}
                  </div>
                `;
              }).join("")}
            </div>
          ` : `<div class="nf-muted-mono">No active Rich Presence application reported right now.</div>`}

          ${discord.spotify ? `
            <div class="nf-spotify-bar">
              ${renderMusicThumb(discord.spotify.albumArtUrl, discord.spotify.album || discord.spotify.song, "is-sm")}
              <div class="nf-spotify-meta">
                <span class="nf-muted-mono">Discord Spotify Activity</span>
                <strong>${esc(discord.spotify.song)} — ${esc(discord.spotify.artist)}</strong>
              </div>
            </div>
          ` : ""}
        </div>
      `;
    }
    if (discord?.status === "error") {
      return `<div class="nf-card nf-muted-text">Lanyard upstream error: ${esc(discord.error || "Request failed")}</div>`;
    }
    return `
      <div class="nf-card nf-setup-card">
        <strong>Waiting for Lanyard indexing</strong>
        <p>Join the public Lanyard Discord server so live presence for ID <code>${esc(discord?.userId || "486492676619894784")}</code> publishes automatically.</p>
        <div class="nf-setup-links">
          <a href="https://discord.gg/lanyard" target="_blank" rel="noopener noreferrer">Join Lanyard Discord ${SVG_EXT}</a>
        </div>
      </div>
    `;
  }

  function renderMusicSection(music) {
    if (state.status === "loading" && !music) {
      return `<div class="nf-skeleton nf-skel-md"></div>`;
    }
    if (music?.status === "live") {
      const tracks = Array.isArray(music.tracks) ? music.tracks : [];
      const lead = tracks[0] || null;
      if (!lead) {
        return `<div class="nf-card nf-muted-text">This YouTube Music playlist has no public tracks yet.</div>`;
      }
      const maxVisible = state.showAllTracks ? tracks.length : Math.min(tracks.length, 9);
      const rotationTracks = tracks.slice(1, maxVisible);
      const totalCount = music.playlist?.itemCount ?? tracks.length;
      const canExpand = tracks.length > 9;

      return `
        <div class="nf-music-stack">
          <div class="nf-card nf-lead-track">
            <div class="nf-lead-left">
              ${renderMusicThumb(lead.thumbnailUrl, lead.title, "is-lg")}
              <div class="nf-lead-info">
                <div class="nf-lead-eyebrow">
                  <span class="nf-inline-live"><i class="nf-dot is-live" aria-hidden="true"></i>Latest in ${esc(music.playlist?.title || "Rotation")}</span>
                  ${lead.addedAt ? `<span class="nf-muted-mono" title="${esc(formatWibDateTime(lead.addedAt))}">· added ${esc(formatRelativeTime(lead.addedAt))}</span>` : ""}
                </div>
                <h4 class="nf-lead-title">
                  ${lead.url
                    ? `<a href="${esc(lead.url)}" target="_blank" rel="noopener noreferrer">${esc(lead.title)}</a>`
                    : esc(lead.title)}
                </h4>
                <div class="nf-lead-artist">${esc(lead.artist)}</div>
              </div>
            </div>
            ${music.playlist?.url ? `
              <a href="${esc(music.playlist.url)}" target="_blank" rel="noopener noreferrer" class="nf-ext-link">
                Open Playlist ${SVG_EXT}
              </a>
            ` : ""}
          </div>

          ${rotationTracks.length ? `
            <div class="nf-rotation-box">
              <div class="nf-rotation-head">
                <span class="nf-sub-lbl">In Rotation</span>
                <div class="nf-rotation-right">
                  <span class="nf-muted-mono">showing ${maxVisible} of ${totalCount}</span>
                  ${canExpand ? `
                    <button type="button" class="nf-inline-link" data-nf-toggle-tracks>
                      ${state.showAllTracks ? "Show fewer" : `Show ${tracks.length} loaded`}
                    </button>
                  ` : ""}
                </div>
              </div>
              <div class="nf-tracks-grid">
                ${rotationTracks.map((t) => `
                  <a href="${esc(t.url || "#")}" target="_blank" rel="noopener noreferrer" class="nf-track-row">
                    ${renderMusicThumb(t.thumbnailUrl, t.title, "is-sm")}
                    <div class="nf-track-info">
                      <div class="nf-track-title">${esc(t.title)}</div>
                      <div class="nf-track-sub">
                        <span class="nf-track-artist">${esc(t.artist)}</span>
                        ${t.addedAt ? `<span class="nf-track-time" title="${esc(formatWibDateTime(t.addedAt))}">${esc(formatRelativeTime(t.addedAt))}</span>` : ""}
                      </div>
                    </div>
                  </a>
                `).join("")}
              </div>
            </div>
          ` : ""}
        </div>
      `;
    }
    if (music?.status === "error") {
      return `<div class="nf-card nf-muted-text">YouTube Data API error: ${esc(music.error || "Request failed")}</div>`;
    }
    return `
      <div class="nf-card nf-setup-card">
        <strong>Connect a Public YouTube Music Playlist</strong>
        <p>Configure <code>YOUTUBE_PLAYLIST_ID</code> and <code>YOUTUBE_API_KEY</code> on <code>playground-worker</code> to sync your public rotation playlist.</p>
      </div>
    `;
  }

  function renderSteamSection(steam) {
    if (state.status === "loading" && !steam) {
      return `<div class="nf-skeleton nf-skel-md"></div>`;
    }
    if (steam?.status === "live") {
      const recent = Array.isArray(steam.recentGames) ? steam.recentGames : [];
      return `
        <div class="nf-steam-stack">
          ${steam.currentGame ? `
            <a href="${esc(steam.currentGame.storeUrl || "#")}" target="_blank" rel="noopener noreferrer" class="nf-card nf-ingame-banner">
              <div class="nf-ingame-art">
                ${renderGameHeader(steam.currentGame.headerUrl, steam.currentGame.name)}
              </div>
              <div class="nf-ingame-body">
                <span class="nf-ingame-tag"><i class="nf-dot is-live is-pulse" aria-hidden="true"></i>Currently In-Game on Steam</span>
                <h4 class="nf-ingame-title">${esc(steam.currentGame.name)}</h4>
                <span class="nf-muted-mono">View on Steam Store ${SVG_EXT}</span>
              </div>
            </a>
          ` : ""}

          ${steam.privacyRestricted ? `
            <div class="nf-card nf-muted-text">
              Steam profile Game Details are currently private. Set Game details to Public to display playtime hours.
            </div>
          ` : ""}

          ${recent.length ? `
            <div class="nf-games-block">
              <div class="nf-games-head">
                <span class="nf-sub-lbl">${steam.isTopOwnedFallback ? "Top Played Library" : "Recently Played (2 Weeks)"}</span>
                ${steam.profile?.profileUrl ? `
                  <a href="${esc(steam.profile.profileUrl)}" target="_blank" rel="noopener noreferrer" class="nf-ext-link">
                    Steam Profile ${SVG_EXT}
                  </a>
                ` : ""}
              </div>
              <div class="nf-games-grid">
                ${recent.map((g) => `
                  <a href="${esc(g.storeUrl || "#")}" target="_blank" rel="noopener noreferrer" class="nf-game-card">
                    ${renderGameHeader(g.headerUrl, g.name)}
                    <div class="nf-game-meta">
                      <div class="nf-game-name">${esc(g.name)}</div>
                      <div class="nf-game-hours">
                        <span>${g.playtime2WeeksHours > 0 ? `${g.playtime2WeeksHours}h recent` : "played earlier"}</span>
                        <span>${g.playtimeTotalHours}h total</span>
                      </div>
                    </div>
                  </a>
                `).join("")}
              </div>
            </div>
          ` : (!steam.privacyRestricted ? `<div class="nf-card nf-muted-text">No recently played games returned for Steam ID ${esc(steam.steamId || "")}.</div>` : "")}
        </div>
      `;
    }
    if (steam?.status === "error") {
      return `<div class="nf-card nf-muted-text">Steam Web API error: ${esc(steam.error || "Request failed")}</div>`;
    }
    return `
      <div class="nf-card nf-setup-card">
        <strong>Connect Steam Web API</strong>
        <p>Configure <code>STEAM_ID</code> and <code>STEAM_API_KEY</code> on <code>playground-worker</code> with public Game Details.</p>
      </div>
    `;
  }

  function renderSections() {
    const activeData = state.previewSample ? sampleFeed : state.liveData;
    const discord = activeData?.discord || null;
    const music = activeData?.music || null;
    const steam = activeData?.steam || null;

    sectionsEl.innerHTML = `
      <!-- 1. Discord Presence -->
      <section class="nf-row" aria-label="Discord Presence">
        <div class="nf-row-aside">
          <div class="nf-row-title-bar">
            <h3>Discord Presence</h3>
            ${discord ? renderSourceBadge(discord.status) : ""}
          </div>
          <p>Real-time desktop/IDE session, custom status, and availability via Lanyard.</p>
          ${discord?.userId ? `<div class="nf-aside-id">id · ${esc(discord.userId)}</div>` : ""}
        </div>
        <div class="nf-row-main">${renderDiscordSection(discord)}</div>
      </section>

      <!-- 2. Listening (YouTube Music) -->
      <section class="nf-row" aria-label="Listening">
        <div class="nf-row-aside">
          <div class="nf-row-title-bar">
            <h3>Listening</h3>
            ${music ? renderSourceBadge(music.status) : ""}
          </div>
          <p>Curated YouTube Music public rotation playlist synced server-side via YouTube Data API v3.</p>
          ${music?.playlist?.itemCount != null ? `<div class="nf-aside-id">yt music · ${music.playlist.itemCount} tracks</div>` : ""}
        </div>
        <div class="nf-row-main">${renderMusicSection(music)}</div>
      </section>

      <!-- 3. Gaming (Steam) -->
      <section class="nf-row" aria-label="Gaming">
        <div class="nf-row-aside">
          <div class="nf-row-title-bar">
            <h3>Gaming</h3>
            ${steam ? renderSourceBadge(steam.status) : ""}
          </div>
          <p>Current Steam session, 2-week rotation, and lifetime playtime hours.</p>
          ${steam?.profile?.personaName ? `<div class="nf-aside-id">steam · ${esc(steam.profile.personaName)}</div>` : ""}
        </div>
        <div class="nf-row-main">${renderSteamSection(steam)}</div>
      </section>
    `;

    // Wire image error fallbacks cleanly (zero broken image icons!)
    sectionsEl.querySelectorAll("[data-nf-img]").forEach((img) => {
      img.addEventListener("error", () => {
        img.hidden = true;
        const fb = img.parentElement?.querySelector(".nf-img-fallback");
        if (fb) fb.hidden = false;
      });
    });

    sectionsEl.querySelector("[data-nf-toggle-tracks]")?.addEventListener("click", () => {
      state.showAllTracks = !state.showAllTracks;
      playSfx("click");
      renderSections();
    });
  }

  function updateElapsedClocksInPlace() {
    state.nowMs = Date.now();
    sectionsEl.querySelectorAll("[data-nf-started]").forEach((el) => {
      const ts = Number(el.dataset.nfStarted);
      if (!ts) return;
      const label = formatElapsedSince(ts, state.nowMs);
      if (label) el.textContent = label;
    });
  }

  async function loadFeed({ refresh = false } = {}) {
    if (state.destroyed) return;
    if (state.abortCtrl) state.abortCtrl.abort();
    const ctrl = new AbortController();
    state.abortCtrl = ctrl;

    if (refresh) {
      state.isRefreshing = true;
      syncControls();
    }

    try {
      const url = refresh ? `${NOW_FEED_ENDPOINT}?refresh=1` : NOW_FEED_ENDPOINT;
      const res = await fetch(url, { headers: { Accept: "application/json" }, signal: ctrl.signal });
      const json = await res.json().catch(() => null);
      if (state.destroyed || ctrl.signal.aborted) return;
      if (!res.ok || !json) {
        throw new Error(json?.error || `HTTP ${res.status}`);
      }

      state.liveData = json;
      memoryCache = { data: json, fetchedAt: Date.now() };
      state.error = null;
      state.status = "ready";
      state.nowMs = Date.now();

      if (json.meta?.refreshBlocked && json.meta?.cooldownSeconds) {
        startCooldown(json.meta.cooldownSeconds);
      } else if (refresh) {
        startCooldown(15);
      }
    } catch (err) {
      if (err?.name === "AbortError" || state.destroyed) return;
      state.error = err instanceof Error ? err.message : "Failed to load Now Feed";
      if (state.status === "loading") state.status = "error";
    } finally {
      if (refresh) state.isRefreshing = false;
      if (!state.destroyed) {
        syncControls();
        renderSections();
      }
    }
  }

  // Wire static buttons
  toggleSampleBtn.addEventListener("click", () => {
    state.previewSample = !state.previewSample;
    playSfx("click");
    syncControls();
    renderSections();
  });

  syncBtn.addEventListener("click", () => {
    if (state.isRefreshing || state.cooldownSeconds > 0) return;
    playSfx("click");
    loadFeed({ refresh: true });
  });

  retryBtn.addEventListener("click", () => {
    playSfx("click");
    loadFeed({ refresh: true });
  });

  // Visibility & 45s auto-poll
  const onVisibility = () => {
    if (!state.destroyed && !state.previewSample && document.visibilityState === "visible") {
      loadFeed();
    }
  };
  document.addEventListener("visibilitychange", onVisibility);

  pollTimer = window.setInterval(() => {
    if (!state.destroyed && !state.previewSample && document.visibilityState === "visible") {
      loadFeed();
    }
  }, AUTO_POLL_MS);

  elapsedTimer = window.setInterval(() => {
    if (!state.destroyed) updateElapsedClocksInPlace();
  }, 30000);

  // Initial render + live fetch
  syncControls();
  renderSections();
  loadFeed();

  return {
    refresh() {
      loadFeed({ refresh: true });
    },
    destroy() {
      state.destroyed = true;
      if (state.abortCtrl) state.abortCtrl.abort();
      if (cooldownTimer) clearInterval(cooldownTimer);
      if (pollTimer) clearInterval(pollTimer);
      if (elapsedTimer) clearInterval(elapsedTimer);
      document.removeEventListener("visibilitychange", onVisibility);
    },
  };
}
