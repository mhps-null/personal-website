import { useCallback, useEffect, useState } from "react";
import {
  createSampleNowFeed,
  fetchNowFeed,
  formatElapsedSince,
} from "../../services/nowFeedApi";
import {
  formatRelativeTime,
  formatWibDateTime,
} from "../../services/githubTelemetry";

const AUTO_POLL_MS = 45 * 1000;
const SAMPLE_NOW_FEED = createSampleNowFeed();

const DISCORD_STATUS_MAP = {
  online: { label: "Online", dotClass: "bg-emerald-500" },
  idle: { label: "Idle", dotClass: "bg-amber-500" },
  dnd: { label: "Do Not Disturb", dotClass: "bg-rose-500" },
  offline: { label: "Offline", dotClass: "bg-ink-muted/60 dark:bg-chalk-muted/60" },
};

function SafeCoverImage({ src, alt, className, fallback }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return fallback;
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

function MusicPlaceholder({ className = "h-16 w-16" }) {
  return (
    <div
      className={`${className} flex shrink-0 items-center justify-center rounded border border-rule bg-paper-subtle text-ink-muted dark:border-rule-dark dark:bg-charcoal-subtle dark:text-chalk-muted`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        className="h-5 w-5"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M9 18V6l11-2v12"
        />
        <circle cx="6" cy="18" r="3" />
        <circle cx="17" cy="16" r="3" />
      </svg>
    </div>
  );
}

function GameHeaderPlaceholder({ title }) {
  return (
    <div className="flex aspect-[460/215] w-full items-center justify-center border-b border-rule bg-paper-subtle px-3 text-center dark:border-rule-dark dark:bg-charcoal-subtle">
      <span className="line-clamp-2 font-mono text-[11px] text-ink-muted dark:text-chalk-muted">
        {title}
      </span>
    </div>
  );
}

function SourceStatusBadge({ status }) {
  if (status === "live") {
    return (
      <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] text-ink-muted dark:text-chalk-muted">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        live
      </span>
    );
  }
  if (status === "error") {
    return (
      <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] text-rose-700 dark:text-rose-400">
        <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
        error
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] text-amber-700 dark:text-amber-400">
      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
      setup required
    </span>
  );
}

export default function NowFeedSection() {
  const [liveData, setLiveData] = useState(null);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [previewSample, setPreviewSample] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadFeed = useCallback(async ({ refresh = false, signal } = {}) => {
    if (refresh) {
      setIsRefreshing(true);
    }

    try {
      const payload = await fetchNowFeed({ refresh, signal });
      setLiveData(payload);
      setError(null);
      setStatus("ready");
      setNowMs(Date.now());

      if (payload?.meta?.refreshBlocked && payload?.meta?.cooldownSeconds) {
        setCooldownSeconds(payload.meta.cooldownSeconds);
      } else if (refresh) {
        setCooldownSeconds(15);
      }
    } catch (err) {
      if (err?.name === "AbortError") return;
      setError(err instanceof Error ? err.message : "Failed to load Now Feed");
      setStatus((prev) => (prev === "loading" ? "error" : prev));
    } finally {
      if (refresh) {
        setIsRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadFeed({ signal: controller.signal });
    return () => controller.abort();
  }, [loadFeed]);

  useEffect(() => {
    if (cooldownSeconds <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSeconds]);

  useEffect(() => {
    if (previewSample) return undefined;

    const tick = () => {
      if (document.visibilityState === "visible") {
        loadFeed();
      }
    };

    const interval = setInterval(tick, AUTO_POLL_MS);
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        loadFeed();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [loadFeed, previewSample]);

  const activeData = previewSample ? SAMPLE_NOW_FEED : liveData;
  const discord = activeData?.discord || null;
  const music = activeData?.music || null;
  const steam = activeData?.steam || null;
  const meta = activeData?.meta || {};

  const connectedCount = [discord, music, steam].filter(
    (s) => s?.status === "live"
  ).length;
  const hasSetupRequired =
    !previewSample &&
    [discord, music, steam].some((s) => s?.status === "setup_required");

  const discordState =
    DISCORD_STATUS_MAP[discord?.discordStatus] || DISCORD_STATUS_MAP.offline;

  const activePlatforms = discord?.activePlatforms
    ? Object.entries(discord.activePlatforms)
        .filter(([, isOn]) => isOn)
        .map(([name]) => name)
    : [];

  return (
    <div className="space-y-14">
      {/* Control & Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rule bg-paper-subtle/40 px-4 py-3 dark:border-rule-dark dark:bg-charcoal-subtle/40">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-ink-muted dark:text-chalk-muted">
          <span className="inline-flex items-center gap-1.5 text-ink dark:text-chalk">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                previewSample
                  ? "bg-amber-500"
                  : status === "loading"
                    ? "animate-pulse bg-current"
                    : connectedCount > 0
                      ? "bg-emerald-500"
                      : "bg-amber-500"
              }`}
            />
            {previewSample
              ? "sample preview mode"
              : status === "loading"
                ? "querying worker..."
                : `${connectedCount}/3 sources live`}
          </span>

          {meta.fetchedAt && !previewSample && (
            <span
              title={formatWibDateTime(meta.fetchedAt) || undefined}
              className="hidden sm:inline"
            >
              {meta.cache === "hit"
                ? "kv cache"
                : meta.cache === "cooldown"
                  ? "cooldown cache"
                  : "fresh sync"}{" "}
              · updated {formatRelativeTime(meta.fetchedAt)}
            </span>
          )}

          {previewSample && (
            <span>showing illustrative payload (toggle back for live endpoint)</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
          <button
            type="button"
            onClick={() => setPreviewSample((v) => !v)}
            className={`rounded border px-2.5 py-1 transition-colors ${
              previewSample
                ? "border-ink bg-ink text-paper dark:border-chalk dark:bg-chalk dark:text-charcoal"
                : "border-rule bg-paper text-ink-muted hover:border-ink-muted hover:text-ink dark:border-rule-dark dark:bg-charcoal dark:text-chalk-muted dark:hover:border-chalk-muted dark:hover:text-chalk"
            }`}
          >
            {previewSample
              ? "Show Live State"
              : hasSetupRequired
                ? "Preview Sample Layout"
                : "Toggle Sample"}
          </button>

          {!previewSample && (
            <button
              type="button"
              onClick={() => loadFeed({ refresh: true })}
              disabled={isRefreshing || cooldownSeconds > 0}
              className="rounded border border-rule bg-paper px-2.5 py-1 text-ink-muted transition-colors hover:border-ink-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-55 dark:border-rule-dark dark:bg-charcoal dark:text-chalk-muted dark:hover:border-chalk-muted dark:hover:text-chalk"
            >
              {isRefreshing
                ? "Syncing..."
                : cooldownSeconds > 0
                  ? `Sync (${cooldownSeconds}s)`
                  : "Sync now"}
            </button>
          )}
        </div>
      </div>

      {error && !previewSample && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rule bg-paper-subtle/50 px-4 py-3 text-xs text-ink dark:border-rule-dark dark:bg-charcoal-subtle/50 dark:text-chalk"
        >
          <span>Unable to reach `/api/now`: {error}</span>
          <button
            type="button"
            onClick={() => loadFeed({ refresh: true })}
            className="font-mono text-[11px] underline underline-offset-4"
          >
            Retry
          </button>
        </div>
      )}

      {/* Section 1: Discord Presence via Lanyard */}
      <section className="grid grid-cols-1 gap-6 border-t border-rule pt-10 dark:border-rule-dark md:grid-cols-[190px_1fr] md:gap-10">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 md:block md:space-y-1">
            <h2 className="text-sm font-medium text-ink dark:text-chalk">
              Discord Presence
            </h2>
            {discord && <SourceStatusBadge status={discord.status} />}
          </div>
          <p className="text-xs leading-relaxed text-ink-muted dark:text-chalk-muted">
            Real-time desktop/IDE session, custom status, and availability via Lanyard.
          </p>
          {discord?.userId && (
            <p className="pt-1 font-mono text-[11px] text-ink-muted dark:text-chalk-muted">
              id · {discord.userId}
            </p>
          )}
        </div>

        <div className="min-w-0 space-y-4">
          {status === "loading" && !activeData ? (
            <div className="h-28 animate-pulse rounded-lg border border-rule bg-paper-subtle/40 dark:border-rule-dark dark:bg-charcoal-subtle/40" />
          ) : discord?.status === "live" ? (
            <div className="space-y-3 rounded-lg border border-rule bg-paper-subtle/30 p-5 dark:border-rule-dark dark:bg-charcoal-subtle/30">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${discordState.dotClass}`}
                    aria-hidden="true"
                  />
                  <span className="text-sm font-medium text-ink dark:text-chalk">
                    {discord.username || "Discord"}
                  </span>
                  <span className="font-mono text-[11px] text-ink-muted dark:text-chalk-muted">
                    · {discordState.label}
                  </span>
                </div>

                {activePlatforms.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 font-mono text-[10.5px] text-ink-muted dark:text-chalk-muted">
                    {activePlatforms.map((plat) => (
                      <span
                        key={plat}
                        className="rounded border border-rule px-2 py-0.5 dark:border-rule-dark"
                      >
                        {plat}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {discord.customStatus && (
                <p className="border-l-2 border-rule pl-3 text-sm italic text-ink-muted dark:border-rule-dark dark:text-chalk-muted">
                  “{discord.customStatus}”
                </p>
              )}

              {Array.isArray(discord.activities) && discord.activities.length > 0 ? (
                <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2">
                  {discord.activities.map((act) => {
                    const elapsed = formatElapsedSince(act.startedAt, nowMs);
                    return (
                      <div
                        key={act.id || act.name}
                        className="rounded-md border border-rule bg-paper p-3.5 dark:border-rule-dark dark:bg-charcoal"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-medium text-ink dark:text-chalk">
                            {act.name}
                          </span>
                          {elapsed && (
                            <span className="shrink-0 font-mono text-[10.5px] text-ink-muted dark:text-chalk-muted">
                              {elapsed}
                            </span>
                          )}
                        </div>
                        {act.details && (
                          <p className="mt-1 truncate text-xs text-ink-muted dark:text-chalk-muted">
                            {act.details}
                          </p>
                        )}
                        {act.state && (
                          <p className="truncate font-mono text-[11px] text-ink-muted/80 dark:text-chalk-muted/80">
                            {act.state}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="font-mono text-xs text-ink-muted dark:text-chalk-muted">
                  No active Rich Presence application reported right now.
                </p>
              )}

              {discord.spotify && (
                <div className="flex items-center gap-3 rounded-md border border-rule bg-paper p-3 dark:border-rule-dark dark:bg-charcoal">
                  <SafeCoverImage
                    key={discord.spotify.albumArtUrl || "sp"}
                    src={discord.spotify.albumArtUrl}
                    alt={discord.spotify.album || discord.spotify.song}
                    className="h-10 w-10 shrink-0 rounded border border-rule object-cover dark:border-rule-dark"
                    fallback={<MusicPlaceholder className="h-10 w-10" />}
                  />
                  <div className="min-w-0">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted dark:text-chalk-muted">
                      Discord Spotify Activity
                    </p>
                    <p className="truncate text-xs font-medium text-ink dark:text-chalk">
                      {discord.spotify.song} — {discord.spotify.artist}
                    </p>
                  </div>
                </div>
              )}
            </div>
          ) : discord?.status === "error" ? (
            <div className="rounded-lg border border-rule bg-paper-subtle/30 p-5 text-xs text-ink-muted dark:border-rule-dark dark:bg-charcoal-subtle/30 dark:text-chalk-muted">
              Lanyard upstream error: {discord.error || "Request failed"}
            </div>
          ) : (
            <div className="space-y-3 rounded-lg border border-rule bg-paper-subtle/30 p-5 dark:border-rule-dark dark:bg-charcoal-subtle/30">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-ink dark:text-chalk">
                  Waiting for Lanyard indexing
                </p>
                <span className="font-mono text-[11px] text-ink-muted dark:text-chalk-muted">
                  Discord ID configured: {discord?.userId || "486492676619894784"}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-ink-muted dark:text-chalk-muted">
                Lanyard does not require any API keys, but it only publishes presence after
                your Discord account joins the public{" "}
                <strong className="font-medium text-ink dark:text-chalk">Lanyard</strong>{" "}
                Discord server.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1 font-mono text-[11px]">
                <a
                  href="https://discord.gg/lanyard"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="editorial-link"
                >
                  Join Lanyard Discord
                </a>
                <span className="text-rule dark:text-rule-dark">·</span>
                <a
                  href="https://github.com/Phineas/lanyard"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="editorial-link"
                >
                  About Lanyard
                </a>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Section 2: Listening via YouTube Music Public Playlist */}
      <section className="grid grid-cols-1 gap-6 border-t border-rule pt-10 dark:border-rule-dark md:grid-cols-[190px_1fr] md:gap-10">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 md:block md:space-y-1">
            <h2 className="text-sm font-medium text-ink dark:text-chalk">
              Listening
            </h2>
            {music && <SourceStatusBadge status={music.status} />}
          </div>
          <p className="text-xs leading-relaxed text-ink-muted dark:text-chalk-muted">
            Curated YouTube Music public rotation playlist synced server-side via
            YouTube Data API v3 — zero background apps.
          </p>
          {music?.playlist?.itemCount != null && (
            <p className="pt-1 font-mono text-[11px] text-ink-muted dark:text-chalk-muted">
              yt music · {music.playlist.itemCount} tracks
            </p>
          )}
        </div>

        <div className="min-w-0 space-y-5">
          {status === "loading" && !activeData ? (
            <div className="h-44 animate-pulse rounded-lg border border-rule bg-paper-subtle/40 dark:border-rule-dark dark:bg-charcoal-subtle/40" />
          ) : music?.status === "live" ? (
            <>
              {(() => {
                const tracks = Array.isArray(music.tracks) ? music.tracks : [];
                const leadTrack = tracks[0] || null;

                if (!leadTrack) {
                  return (
                    <div className="rounded-lg border border-rule bg-paper-subtle/30 p-5 text-xs text-ink-muted dark:border-rule-dark dark:bg-charcoal-subtle/30 dark:text-chalk-muted">
                      This YouTube Music playlist has no public tracks yet. Add songs
                      to your playlist to populate this section automatically.
                    </div>
                  );
                }

                return (
                  <div className="space-y-4">
                    <div className="flex flex-col gap-4 rounded-lg border border-rule bg-paper-subtle/30 p-5 dark:border-rule-dark dark:bg-charcoal-subtle/30 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-center gap-4">
                        <SafeCoverImage
                          key={leadTrack.thumbnailUrl || leadTrack.videoId}
                          src={leadTrack.thumbnailUrl}
                          alt={leadTrack.title}
                          className="h-16 w-16 shrink-0 rounded border border-rule object-cover dark:border-rule-dark"
                          fallback={<MusicPlaceholder className="h-16 w-16" />}
                        />

                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px] uppercase tracking-wider text-ink-muted dark:text-chalk-muted">
                            <span className="inline-flex items-center gap-1.5 text-ink dark:text-chalk">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                              Latest in {music.playlist?.title || "Rotation"}
                            </span>
                            {leadTrack.addedAt && (
                              <span
                                title={formatWibDateTime(leadTrack.addedAt) || undefined}
                              >
                                · added {formatRelativeTime(leadTrack.addedAt)}
                              </span>
                            )}
                          </div>

                          <h3 className="truncate font-serif text-xl text-ink dark:text-chalk">
                            {leadTrack.url ? (
                              <a
                                href={leadTrack.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="hover:underline underline-offset-4"
                              >
                                {leadTrack.title}
                              </a>
                            ) : (
                              leadTrack.title
                            )}
                          </h3>

                          <p className="truncate text-xs text-ink-muted dark:text-chalk-muted">
                            {leadTrack.artist}
                          </p>
                        </div>
                      </div>

                      {music.playlist?.url && (
                        <a
                          href={music.playlist.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="shrink-0 font-mono text-[11px] text-ink-muted hover:text-ink dark:text-chalk-muted dark:hover:text-chalk"
                        >
                          Open Playlist ↗
                        </a>
                      )}
                    </div>

                    {tracks.length > 1 && (
                      <div className="rounded-lg border border-rule bg-paper-subtle/20 p-4 dark:border-rule-dark dark:bg-charcoal-subtle/20">
                        <div className="mb-3 flex items-center justify-between border-b border-rule pb-2 dark:border-rule-dark">
                          <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted dark:text-chalk-muted">
                            In Rotation
                          </span>
                          <span className="font-mono text-[11px] text-ink-muted dark:text-chalk-muted">
                            showing {Math.min(tracks.length, 9)} of{" "}
                            {music.playlist?.itemCount ?? tracks.length}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          {tracks.slice(1, 9).map((track, idx) => (
                            <a
                              key={track.videoId || `${track.title}-${idx}`}
                              href={track.url || "#"}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="group flex items-center gap-3 rounded-md border border-rule bg-paper p-2.5 transition-colors hover:border-ink-muted dark:border-rule-dark dark:bg-charcoal dark:hover:border-chalk-muted"
                            >
                              <SafeCoverImage
                                key={track.thumbnailUrl || track.videoId}
                                src={track.thumbnailUrl}
                                alt={track.title}
                                className="h-10 w-10 shrink-0 rounded border border-rule object-cover dark:border-rule-dark"
                                fallback={<MusicPlaceholder className="h-10 w-10" />}
                              />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-medium text-ink group-hover:underline underline-offset-4 dark:text-chalk">
                                  {track.title}
                                </p>
                                <div className="flex items-center justify-between gap-2 text-[11px] text-ink-muted dark:text-chalk-muted">
                                  <span className="truncate">{track.artist}</span>
                                  {track.addedAt && (
                                    <span
                                      title={
                                        formatWibDateTime(track.addedAt) || undefined
                                      }
                                      className="shrink-0 font-mono text-[10px] opacity-80"
                                    >
                                      {formatRelativeTime(track.addedAt)}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </>
          ) : music?.status === "error" ? (
            <div className="rounded-lg border border-rule bg-paper-subtle/30 p-5 text-xs text-ink-muted dark:border-rule-dark dark:bg-charcoal-subtle/30 dark:text-chalk-muted">
              YouTube Data API error: {music.error || "Request failed"}
            </div>
          ) : (
            <div className="space-y-3 rounded-lg border border-rule bg-paper-subtle/30 p-5 dark:border-rule-dark dark:bg-charcoal-subtle/30">
              <p className="text-sm font-medium text-ink dark:text-chalk">
                Connect a Public YouTube Music Playlist
              </p>
              <p className="text-xs leading-relaxed text-ink-muted dark:text-chalk-muted">
                Zero background apps required: create or pick a{" "}
                <strong className="font-medium text-ink dark:text-chalk">
                  Public
                </strong>{" "}
                (or{" "}
                <strong className="font-medium text-ink dark:text-chalk">
                  Unlisted
                </strong>
                ) rotation playlist in YouTube Music, enable{" "}
                <strong className="font-medium text-ink dark:text-chalk">
                  YouTube Data API v3
                </strong>{" "}
                in Google Cloud Console, then set{" "}
                <code className="text-ink dark:text-chalk">YOUTUBE_PLAYLIST_ID</code>{" "}
                and secret{" "}
                <code className="text-ink dark:text-chalk">YOUTUBE_API_KEY</code> on{" "}
                <code className="text-ink dark:text-chalk">playground-worker</code>.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1 font-mono text-[11px]">
                <a
                  href="https://console.cloud.google.com/apis/library/youtube.googleapis.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="editorial-link"
                >
                  Enable YouTube Data API v3
                </a>
                <span className="text-rule dark:text-rule-dark">·</span>
                <a
                  href="https://music.youtube.com/library/playlists"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="editorial-link"
                >
                  Open YouTube Music Playlists
                </a>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Section 3: Gaming via Steam */}
      <section className="grid grid-cols-1 gap-6 border-t border-rule pt-10 dark:border-rule-dark md:grid-cols-[190px_1fr] md:gap-10">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 md:block md:space-y-1">
            <h2 className="text-sm font-medium text-ink dark:text-chalk">
              Gaming
            </h2>
            {steam && <SourceStatusBadge status={steam.status} />}
          </div>
          <p className="text-xs leading-relaxed text-ink-muted dark:text-chalk-muted">
            Current Steam session, 2-week rotation, and lifetime playtime hours.
          </p>
          {steam?.profile?.personaName && (
            <p className="pt-1 font-mono text-[11px] text-ink-muted dark:text-chalk-muted">
              steam · {steam.profile.personaName}
            </p>
          )}
        </div>

        <div className="min-w-0 space-y-5">
          {status === "loading" && !activeData ? (
            <div className="h-44 animate-pulse rounded-lg border border-rule bg-paper-subtle/40 dark:border-rule-dark dark:bg-charcoal-subtle/40" />
          ) : steam?.status === "live" ? (
            <>
              {steam.currentGame && (
                <a
                  href={steam.currentGame.storeUrl || "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex flex-col overflow-hidden rounded-lg border border-rule bg-paper-subtle/30 transition-colors hover:border-ink-muted dark:border-rule-dark dark:bg-charcoal-subtle/30 dark:hover:border-chalk-muted sm:flex-row"
                >
                  <div className="sm:w-56 shrink-0">
                    <SafeCoverImage
                      key={steam.currentGame.headerUrl || steam.currentGame.name}
                      src={steam.currentGame.headerUrl}
                      alt={steam.currentGame.name}
                      className="h-full w-full object-cover"
                      fallback={<GameHeaderPlaceholder title={steam.currentGame.name} />}
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-center p-4 space-y-1">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                      Currently In-Game on Steam
                    </span>
                    <h3 className="font-serif text-xl text-ink group-hover:underline underline-offset-4 dark:text-chalk">
                      {steam.currentGame.name}
                    </h3>
                  </div>
                </a>
              )}

              {steam.privacyRestricted && (
                <div className="rounded-lg border border-rule bg-paper-subtle/40 p-4 text-xs text-ink-muted dark:border-rule-dark dark:bg-charcoal-subtle/40 dark:text-chalk-muted">
                  Steam profile Game Details are currently private. Set{" "}
                  <strong className="font-medium text-ink dark:text-chalk">
                    Game details → Public
                  </strong>{" "}
                  in Steam Privacy Settings to expose playtime hours.
                </div>
              )}

              {Array.isArray(steam.recentGames) && steam.recentGames.length > 0 ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between font-mono text-[11px] text-ink-muted dark:text-chalk-muted">
                    <span className="uppercase tracking-wider">
                      {steam.isTopOwnedFallback
                        ? "Top Played Library"
                        : "Recently Played (2 Weeks)"}
                    </span>
                    {steam.profile?.profileUrl && (
                      <a
                        href={steam.profile.profileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-ink dark:hover:text-chalk"
                      >
                        Steam Profile ↗
                      </a>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                    {steam.recentGames.map((game) => (
                      <a
                        key={game.appid}
                        href={game.storeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group overflow-hidden rounded-lg border border-rule bg-paper transition-colors hover:border-ink-muted dark:border-rule-dark dark:bg-charcoal dark:hover:border-chalk-muted"
                      >
                        <SafeCoverImage
                          key={game.headerUrl || game.appid}
                          src={game.headerUrl}
                          alt={game.name}
                          className="aspect-[460/215] w-full border-b border-rule object-cover grayscale-[15%] transition-all group-hover:grayscale-0 dark:border-rule-dark"
                          fallback={<GameHeaderPlaceholder title={game.name} />}
                        />
                        <div className="space-y-1 p-3">
                          <h3 className="truncate text-xs font-medium text-ink group-hover:underline underline-offset-4 dark:text-chalk">
                            {game.name}
                          </h3>
                          <div className="flex items-center justify-between font-mono text-[10.5px] tabular-nums text-ink-muted dark:text-chalk-muted">
                            <span>
                              {game.playtime2WeeksHours > 0
                                ? `${game.playtime2WeeksHours}h recent`
                                : "played earlier"}
                            </span>
                            <span>{game.playtimeTotalHours}h total</span>
                          </div>
                        </div>
                      </a>
                    ))}
                  </div>
                </div>
              ) : (
                !steam.privacyRestricted && (
                  <div className="rounded-lg border border-rule bg-paper-subtle/30 p-5 text-xs text-ink-muted dark:border-rule-dark dark:bg-charcoal-subtle/30 dark:text-chalk-muted">
                    No recently played games returned for Steam ID {steam.steamId}.
                  </div>
                )
              )}
            </>
          ) : steam?.status === "error" ? (
            <div className="rounded-lg border border-rule bg-paper-subtle/30 p-5 text-xs text-ink-muted dark:border-rule-dark dark:bg-charcoal-subtle/30 dark:text-chalk-muted">
              Steam Web API error: {steam.error || "Request failed"}
            </div>
          ) : (
            <div className="space-y-3 rounded-lg border border-rule bg-paper-subtle/30 p-5 dark:border-rule-dark dark:bg-charcoal-subtle/30">
              <p className="text-sm font-medium text-ink dark:text-chalk">
                Connect Steam Web API
              </p>
              <p className="text-xs leading-relaxed text-ink-muted dark:text-chalk-muted">
                Set Cloudflare Worker variable{" "}
                <code className="text-ink dark:text-chalk">STEAM_ID</code> (your 64-bit
                Steam ID) and secret{" "}
                <code className="text-ink dark:text-chalk">STEAM_API_KEY</code>, and keep{" "}
                <strong className="font-medium text-ink dark:text-chalk">
                  Game details → Public
                </strong>{" "}
                in Steam Privacy Settings.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1 font-mono text-[11px]">
                <a
                  href="https://steamcommunity.com/dev/apikey"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="editorial-link"
                >
                  Get Steam API Key
                </a>
                <span className="text-rule dark:text-rule-dark">·</span>
                <a
                  href="https://steamid.io/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="editorial-link"
                >
                  Find 64-bit Steam ID
                </a>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
