import { useState } from "react";
import ContributionHeatmap from "../components/Playground/ContributionHeatmap";
import ActivityPulse from "../components/Playground/ActivityPulse";
import GuestbookSection from "../components/Playground/GuestbookSection";
import NowFeedSection from "../components/Playground/NowFeedSection";
import AskHarisSection from "../components/Playground/AskHarisSection";
import {
  createSampleTelemetry,
  formatRelativeTime,
  useGithubTelemetry,
} from "../services/githubTelemetry";

const SAMPLE_TELEMETRY = createSampleTelemetry();

export default function PlaygroundPage({
  onNavigate,
  activeExperiment = "telemetry",
}) {
  const { data, status, error, needsToken, isRefreshing, refreshNow } =
    useGithubTelemetry();
  const [selectedDate, setSelectedDate] = useState(null);
  const [preferLiveOnly, setPreferLiveOnly] = useState(false);
  const [previewSampleMatrix, setPreviewSampleMatrix] = useState(false);

  const isGuestbook = activeExperiment === "guestbook";
  const isNow = activeExperiment === "now";
  const isAi = activeExperiment === "ai";
  const isTelemetry = !isGuestbook && !isNow && !isAi;

  const handleLinkNav = (e, target) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    onNavigate?.(target);
  };

  const isUsingSampleFallback = !data && status === "error" && !preferLiveOnly;
  const activeData = data || (isUsingSampleFallback ? SAMPLE_TELEMETRY : null);
  const meta = activeData?.meta || {};

  const statusText = (() => {
    if (status === "loading" && !activeData) return "syncing github telemetry…";
    if (meta.isSample) return "offline · sample preview";
    if (meta.refreshBlocked) {
      return `cached · cooldown ${meta.cooldownSeconds}s`;
    }
    if (meta.stale) return "stale cache · fallback";
    if (meta.mode === "public-rest") {
      return "live · public rest (add GITHUB_TOKEN for heatmap)";
    }
    const ageLabel =
      meta.ageSeconds >= 60
        ? `${Math.floor(meta.ageSeconds / 60)}m ago`
        : meta.ageSeconds > 0
          ? `${meta.ageSeconds}s ago`
          : "just now";
    return `live · graphql · synced ${ageLabel}`;
  })();

  const summary = activeData?.summary;
  const calendarDays =
    activeData?.calendar?.days?.length
      ? activeData.calendar.days
      : previewSampleMatrix
        ? SAMPLE_TELEMETRY.calendar.days
        : [];
  const isSampleMatrixOnly =
    !(activeData?.calendar?.days?.length) && previewSampleMatrix;
  const languages = activeData?.languages || [];
  const repos = activeData?.repos || [];
  const pulse = activeData?.pulse || [];

  return (
    <article className="space-y-14">
      {/* Header */}
      <header className="grid grid-cols-1 gap-6 md:grid-cols-[190px_1fr] md:gap-10">
        <div>
          <a
            href="/"
            onClick={(e) => handleLinkNav(e, "/")}
            className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink dark:text-chalk-muted dark:hover:text-chalk"
          >
            <span aria-hidden="true">←</span>
            <span>Back</span>
          </a>
        </div>

        <div className="max-w-[65ch] space-y-4">
          <div className="space-y-1.5">
            <h1 className="text-xl font-medium tracking-[-0.02em] text-ink dark:text-chalk">
              Playground
            </h1>
            <p className="font-mono text-xs text-ink-muted dark:text-chalk-muted">
              Cloudflare Workers · KV Cache · D1 SQLite · Workers AI · Turnstile
            </p>
          </div>

          <p className="text-[15.5px] leading-[1.72] text-ink/90 dark:text-chalk/90">
            <em className="font-serif text-[17.5px] text-ink dark:text-chalk">
              Live systems and interactive experiments.
            </em>{" "}
            A space for connecting this site to external services and serverless
            primitives on the edge — powered by{" "}
            <span className="font-mono text-[13.5px] text-ink dark:text-chalk">
              playground-worker
            </span>
            , Workers KV, and Cloudflare D1.
          </p>

          {/* Experiment registry tabs */}
          <div className="flex flex-wrap items-center gap-2 pt-1 font-mono text-[11px]">
            <a
              href="/playground"
              onClick={(e) => handleLinkNav(e, "/playground")}
              aria-current={isTelemetry ? "page" : undefined}
              className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 ${
                isTelemetry
                  ? "border-ink bg-ink text-paper dark:border-chalk dark:bg-chalk dark:text-charcoal"
                  : "border-rule bg-paper-subtle text-ink-muted hover:border-ink-muted hover:text-ink dark:border-rule-dark dark:bg-charcoal-subtle dark:text-chalk-muted dark:hover:border-chalk-muted dark:hover:text-chalk"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  meta.isSample || status === "error"
                    ? "bg-amber-500"
                    : status === "loading"
                      ? "bg-current animate-pulse"
                      : "bg-emerald-500"
                }`}
              />
              #01 github-telemetry
            </a>

            <a
              href="/playground/guestbook"
              onClick={(e) => handleLinkNav(e, "/playground/guestbook")}
              aria-current={isGuestbook ? "page" : undefined}
              className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 ${
                isGuestbook
                  ? "border-ink bg-ink text-paper dark:border-chalk dark:bg-chalk dark:text-charcoal"
                  : "border-rule bg-paper-subtle text-ink-muted hover:border-ink-muted hover:text-ink dark:border-rule-dark dark:bg-charcoal-subtle dark:text-chalk-muted dark:hover:border-chalk-muted dark:hover:text-chalk"
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              #02 d1-guestbook
            </a>

            <a
              href="/playground/now"
              onClick={(e) => handleLinkNav(e, "/playground/now")}
              aria-current={isNow ? "page" : undefined}
              className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 ${
                isNow
                  ? "border-ink bg-ink text-paper dark:border-chalk dark:bg-chalk dark:text-charcoal"
                  : "border-rule bg-paper-subtle text-ink-muted hover:border-ink-muted hover:text-ink dark:border-rule-dark dark:bg-charcoal-subtle dark:text-chalk-muted dark:hover:border-chalk-muted dark:hover:text-chalk"
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              #03 now-feed
            </a>

            <a
              href="/playground/ai"
              onClick={(e) => handleLinkNav(e, "/playground/ai")}
              aria-current={isAi ? "page" : undefined}
              className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 ${
                isAi
                  ? "border-ink bg-ink text-paper dark:border-chalk dark:bg-chalk dark:text-charcoal"
                  : "border-rule bg-paper-subtle text-ink-muted hover:border-ink-muted hover:text-ink dark:border-rule-dark dark:bg-charcoal-subtle dark:text-chalk-muted dark:hover:border-chalk-muted dark:hover:text-chalk"
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              #04 ask-haris
            </a>
          </div>

          {isTelemetry && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-3 dark:border-rule-dark">
              <p
                aria-live="polite"
                className="font-mono text-[11px] text-ink-muted dark:text-chalk-muted"
              >
                {statusText}
              </p>

              <div className="flex items-center gap-2">
                {status === "error" && !data && (
                  <button
                    type="button"
                    onClick={() => setPreferLiveOnly((v) => !v)}
                    className="rounded-md border border-rule px-2.5 py-1 font-mono text-[11px] text-ink-muted hover:text-ink dark:border-rule-dark dark:text-chalk-muted dark:hover:text-chalk"
                  >
                    {preferLiveOnly ? "Show sample preview" : "Hide sample"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={refreshNow}
                  disabled={isRefreshing}
                  className="inline-flex h-8 items-center rounded-md border border-rule bg-paper-subtle px-3 font-mono text-[11px] font-medium text-ink hover:border-ink-muted disabled:opacity-50 dark:border-rule-dark dark:bg-charcoal-subtle dark:text-chalk dark:hover:border-chalk-muted"
                >
                  {isRefreshing ? "Syncing…" : "Sync now"}
                </button>
              </div>
            </div>
          )}
        </div>
      </header>

      {isGuestbook ? (
        <GuestbookSection />
      ) : isNow ? (
        <NowFeedSection />
      ) : isAi ? (
        <AskHarisSection />
      ) : (
        <>
          {/* Setup notice when GITHUB_TOKEN isn't bound yet */}
      {(needsToken || status === "error") && (
        <section className="grid grid-cols-1 gap-6 border-t border-rule pt-8 dark:border-rule-dark md:grid-cols-[190px_1fr] md:gap-10">
          <div className="space-y-1">
            <h2 className="text-sm font-medium text-ink dark:text-chalk">
              Token Setup
            </h2>
            <p className="font-mono text-[11px] text-amber-700 dark:text-amber-400">
              awaiting secret
            </p>
          </div>
          <div className="space-y-3 rounded-lg border border-rule bg-paper-subtle/60 p-4 text-xs leading-relaxed text-ink-muted dark:border-rule-dark dark:bg-charcoal-subtle/60 dark:text-chalk-muted">
            <p>
              {error
                ? `GitHub API returned: ${error}. `
                : "GitHub GraphQL heatmap and anonymized private counts require a read-only token. "}
              Add{" "}
              <code className="font-mono text-ink dark:text-chalk">
                GITHUB_TOKEN
              </code>{" "}
              as a Secret on{" "}
              <code className="font-mono text-ink dark:text-chalk">
                playground-worker
              </code>{" "}
              via Cloudflare Dashboard or{" "}
              <code className="font-mono text-ink dark:text-chalk">
                npx wrangler secret put GITHUB_TOKEN
              </code>{" "}
              inside <code className="font-mono">worker/playground-worker/</code>, then click{" "}
              <strong className="font-medium text-ink dark:text-chalk">
                Sync now
              </strong>
              .
            </p>
            {data && !(data.calendar?.days?.length) && (
              <button
                type="button"
                onClick={() => setPreviewSampleMatrix((v) => !v)}
                className="editorial-link font-mono text-[11px] text-ink dark:text-chalk"
              >
                {previewSampleMatrix
                  ? "Hide sample heatmap preview"
                  : "Preview sample 365-day heatmap"}
              </button>
            )}
          </div>
        </section>
      )}

      {/* Loading skeleton */}
      {status === "loading" && !activeData && (
        <section className="grid grid-cols-1 gap-6 border-t border-rule pt-10 dark:border-rule-dark md:grid-cols-[190px_1fr] md:gap-10">
          <div className="text-sm font-medium text-ink dark:text-chalk">
            Telemetry
          </div>
          <div className="space-y-3">
            <div className="h-24 animate-pulse rounded-lg border border-rule bg-paper-subtle/60 dark:border-rule-dark dark:bg-charcoal-subtle/60" />
            <div className="h-36 animate-pulse rounded-lg border border-rule bg-paper-subtle/60 dark:border-rule-dark dark:bg-charcoal-subtle/60" />
          </div>
        </section>
      )}

      {activeData && (
        <>
          {/* Section 1: Overview & Languages */}
          <section className="grid grid-cols-1 gap-6 border-t border-rule pt-10 dark:border-rule-dark md:grid-cols-[190px_1fr] md:gap-10">
            <div className="space-y-1">
              <h2 className="text-sm font-medium text-ink dark:text-chalk">
                Overview
              </h2>
              <p className="text-xs leading-relaxed text-ink-muted dark:text-chalk-muted">
                Rolling 365-day cadence and primary languages.
              </p>
              {activeData.profile?.url && (
                <p className="pt-1 font-mono text-[11px]">
                  <a
                    href={activeData.profile.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="editorial-link text-ink dark:text-chalk"
                  >
                    @{activeData.profile.login} ↗
                  </a>
                </p>
              )}
            </div>

            <div className="min-w-0 space-y-6">
              {summary ? (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div className="rounded-lg border border-rule bg-paper-subtle/40 p-3.5 dark:border-rule-dark dark:bg-charcoal-subtle/40">
                    <p className="text-xs text-ink-muted dark:text-chalk-muted">
                      Contributions
                    </p>
                    <p className="mt-1 font-mono text-xl font-medium text-ink dark:text-chalk">
                      {summary.totalContributions}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-ink-muted/80 dark:text-chalk-muted/80">
                      {summary.restrictedContributions > 0
                        ? `${summary.restrictedContributions} private incl.`
                        : "365d total"}
                    </p>
                  </div>

                  <div className="rounded-lg border border-rule bg-paper-subtle/40 p-3.5 dark:border-rule-dark dark:bg-charcoal-subtle/40">
                    <p className="text-xs text-ink-muted dark:text-chalk-muted">
                      Current Streak
                    </p>
                    <p className="mt-1 font-mono text-xl font-medium text-ink dark:text-chalk">
                      {summary.currentStreak}d
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-ink-muted/80 dark:text-chalk-muted/80">
                      {summary.last7Days} in last 7d
                    </p>
                  </div>

                  <div className="rounded-lg border border-rule bg-paper-subtle/40 p-3.5 dark:border-rule-dark dark:bg-charcoal-subtle/40">
                    <p className="text-xs text-ink-muted dark:text-chalk-muted">
                      Longest Streak
                    </p>
                    <p className="mt-1 font-mono text-xl font-medium text-ink dark:text-chalk">
                      {summary.longestStreak}d
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-ink-muted/80 dark:text-chalk-muted/80">
                      {summary.activeDays} active days
                    </p>
                  </div>

                  <div className="rounded-lg border border-rule bg-paper-subtle/40 p-3.5 dark:border-rule-dark dark:bg-charcoal-subtle/40">
                    <p className="text-xs text-ink-muted dark:text-chalk-muted">
                      Last 30 Days
                    </p>
                    <p className="mt-1 font-mono text-xl font-medium text-ink dark:text-chalk">
                      {summary.last30Days}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-ink-muted/80 dark:text-chalk-muted/80">
                      {summary.pullRequests} PRs · {summary.issues} issues
                    </p>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                  <div className="rounded-lg border border-rule bg-paper-subtle/40 p-3.5 dark:border-rule-dark dark:bg-charcoal-subtle/40">
                    <p className="text-xs text-ink-muted dark:text-chalk-muted">
                      Public Repos
                    </p>
                    <p className="mt-1 font-mono text-xl font-medium text-ink dark:text-chalk">
                      {activeData.profile?.publicRepos ?? repos.length}
                    </p>
                  </div>
                  <div className="rounded-lg border border-rule bg-paper-subtle/40 p-3.5 dark:border-rule-dark dark:bg-charcoal-subtle/40">
                    <p className="text-xs text-ink-muted dark:text-chalk-muted">
                      Followers
                    </p>
                    <p className="mt-1 font-mono text-xl font-medium text-ink dark:text-chalk">
                      {activeData.profile?.followers ?? 0}
                    </p>
                  </div>
                  <div className="rounded-lg border border-rule bg-paper-subtle/40 p-3.5 dark:border-rule-dark dark:bg-charcoal-subtle/40">
                    <p className="text-xs text-ink-muted dark:text-chalk-muted">
                      Recent Events
                    </p>
                    <p className="mt-1 font-mono text-xl font-medium text-ink dark:text-chalk">
                      {pulse.length}
                    </p>
                  </div>
                </div>
              )}

              {languages.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-ink-muted dark:text-chalk-muted">
                    <span>Language Footprint (recent public repos)</span>
                    <span className="font-mono text-[11px]">
                      {languages[0]?.name} {languages[0]?.percentage}%
                    </span>
                  </div>
                  <div className="flex h-2 w-full overflow-hidden rounded-full bg-rule dark:bg-rule-dark">
                    {languages.map((lang) => (
                      <div
                        key={lang.name}
                        style={{
                          width: `${lang.percentage}%`,
                          backgroundColor: lang.color || "#65645f",
                        }}
                        title={`${lang.name}: ${lang.percentage}%`}
                      />
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-ink-muted dark:text-chalk-muted">
                    {languages.map((lang) => (
                      <span
                        key={lang.name}
                        className="inline-flex items-center gap-1.5"
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: lang.color || "#65645f" }}
                          aria-hidden="true"
                        />
                        <span className="text-ink dark:text-chalk">
                          {lang.name}
                        </span>
                        <span>{lang.percentage}%</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Section 2: 365-Day Heatmap */}
          {calendarDays.length > 0 && (
            <section className="grid grid-cols-1 gap-6 border-t border-rule pt-10 dark:border-rule-dark md:grid-cols-[190px_1fr] md:gap-10">
              <div className="space-y-1">
                <h2 className="text-sm font-medium text-ink dark:text-chalk">
                  Activity Matrix
                </h2>
                <p className="text-xs leading-relaxed text-ink-muted dark:text-chalk-muted">
                  Daily commits, PRs, and anonymized private activity.
                </p>
                {isSampleMatrixOnly && (
                  <p className="font-mono text-[11px] text-amber-700 dark:text-amber-400">
                    sample preview
                  </p>
                )}
              </div>

              <div className="min-w-0">
                <ContributionHeatmap
                  days={calendarDays}
                  selectedDate={selectedDate}
                  onSelectDate={setSelectedDate}
                />
              </div>
            </section>
          )}

          {/* Section 3: Live Commit & Activity Pulse */}
          <section className="grid grid-cols-1 gap-6 border-t border-rule pt-10 dark:border-rule-dark md:grid-cols-[190px_1fr] md:gap-10">
            <div className="space-y-1">
              <h2 className="text-sm font-medium text-ink dark:text-chalk">
                Activity Pulse
              </h2>
              <p className="text-xs leading-relaxed text-ink-muted dark:text-chalk-muted">
                Latest public commits, pull requests, and repository events.
              </p>
            </div>

            <div className="min-w-0">
              <ActivityPulse
                pulse={pulse}
                selectedDate={selectedDate}
                onClearDate={() => setSelectedDate(null)}
              />
            </div>
          </section>

          {/* Section 4: Recently Active Public Repos */}
          {repos.length > 0 && (
            <section className="grid grid-cols-1 gap-6 border-t border-rule pt-10 dark:border-rule-dark md:grid-cols-[190px_1fr] md:gap-10">
              <div className="space-y-1">
                <h2 className="text-sm font-medium text-ink dark:text-chalk">
                  Active Repos
                </h2>
                <p className="text-xs leading-relaxed text-ink-muted dark:text-chalk-muted">
                  Public repositories ordered by latest push.
                </p>
              </div>

              <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
                {repos.slice(0, 6).map((repo) => (
                  <a
                    key={repo.nameWithOwner}
                    href={repo.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex flex-col justify-between gap-2 rounded-lg border border-rule p-3.5 hover:border-ink-muted/60 dark:border-rule-dark dark:hover:border-chalk-muted/60"
                  >
                    <div className="space-y-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-mono text-xs font-medium text-ink group-hover:underline dark:text-chalk">
                          {repo.name} ↗
                        </span>
                        <span className="font-mono text-[11px] text-ink-muted dark:text-chalk-muted">
                          {formatRelativeTime(repo.pushedAt)}
                        </span>
                      </div>
                      {repo.description && (
                        <p className="line-clamp-2 text-xs leading-relaxed text-ink-muted dark:text-chalk-muted">
                          {repo.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-3 pt-1 font-mono text-[11px] text-ink-muted/85 dark:text-chalk-muted/80">
                      {repo.language && (
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{
                              backgroundColor: repo.languageColor || "#65645f",
                            }}
                            aria-hidden="true"
                          />
                          {repo.language}
                        </span>
                      )}
                      <span>★ {repo.stars}</span>
                      <span>branch:{repo.branch}</span>
                    </div>
                  </a>
                ))}
              </div>
            </section>
          )}
            </>
          )}
        </>
      )}
    </article>
  );
}
