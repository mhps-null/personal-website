import { useMemo, useState } from "react";
import {
  formatRelativeTime,
  formatWibDateTime,
} from "../../services/githubTelemetry";

const TYPE_FILTERS = [
  { id: "all", label: "All" },
  { id: "commit", label: "Commits" },
  { id: "pr", label: "PRs" },
  { id: "repo", label: "Repos & Issues" },
];

function TypeBadge({ item }) {
  if (item.type === "commit") {
    return (
      <span className="inline-flex items-center rounded border border-rule bg-paper px-1.5 py-0.5 font-mono text-[11px] text-ink dark:border-rule-dark dark:bg-charcoal dark:text-chalk">
        {item.sha || "commit"}
      </span>
    );
  }
  if (item.type === "pr") {
    return (
      <span className="inline-flex items-center rounded border border-emerald-700/30 bg-emerald-700/10 px-1.5 py-0.5 font-mono text-[11px] text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-400/10 dark:text-emerald-400">
        PR #{item.number} · {item.action}
      </span>
    );
  }
  if (item.type === "issue") {
    return (
      <span className="inline-flex items-center rounded border border-rule bg-paper px-1.5 py-0.5 font-mono text-[11px] text-ink-muted dark:border-rule-dark dark:bg-charcoal dark:text-chalk-muted">
        Issue #{item.number} · {item.action}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded border border-rule bg-paper px-1.5 py-0.5 font-mono text-[11px] text-ink-muted dark:border-rule-dark dark:bg-charcoal dark:text-chalk-muted">
      {item.action || "repo"}
    </span>
  );
}

export default function ActivityPulse({
  pulse = [],
  selectedDate = null,
  onClearDate,
}) {
  const [typeFilter, setTypeFilter] = useState("all");
  const [repoFilter, setRepoFilter] = useState("all");
  const [expandedId, setExpandedId] = useState(null);
  const [copiedSha, setCopiedSha] = useState(null);

  const repoOptions = useMemo(() => {
    const counts = new Map();
    for (const item of pulse) {
      if (!item.repoShort) continue;
      counts.set(item.repoShort, (counts.get(item.repoShort) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, count]) => ({
      name,
      count,
    }));
  }, [pulse]);

  const effectiveRepoFilter = useMemo(() => {
    if (repoFilter === "all") return "all";
    return repoOptions.some((r) => r.name === repoFilter) ? repoFilter : "all";
  }, [repoFilter, repoOptions]);

  const dateMatches = useMemo(() => {
    if (!selectedDate) return pulse;
    return pulse.filter((item) => {
      if (!item.date) return false;
      const wibDate = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(item.date));
      const utcDate = item.date.slice(0, 10);
      return wibDate === selectedDate || utcDate === selectedDate;
    });
  }, [pulse, selectedDate]);

  const hasExactDateMatches = Boolean(selectedDate && dateMatches.length > 0);
  const baseList = selectedDate && hasExactDateMatches ? dateMatches : pulse;

  const filteredPulse = useMemo(() => {
    return baseList.filter((item) => {
      if (effectiveRepoFilter !== "all" && item.repoShort !== effectiveRepoFilter)
        return false;
      if (typeFilter === "all") return true;
      if (typeFilter === "repo") {
        return item.type === "repo" || item.type === "issue";
      }
      return item.type === typeFilter;
    });
  }, [baseList, effectiveRepoFilter, typeFilter]);

  const handleCopySha = (sha) => {
    navigator.clipboard?.writeText(sha);
    setCopiedSha(sha);
    setTimeout(() => setCopiedSha(null), 1800);
  };

  return (
    <div className="space-y-4">
      {/* Controls bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {TYPE_FILTERS.map((f) => {
            const active = typeFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setTypeFilter(f.id)}
                className={`rounded-md border px-2.5 py-1 text-xs ${
                  active
                    ? "border-ink bg-ink font-medium text-paper dark:border-chalk dark:bg-chalk dark:text-charcoal"
                    : "border-rule text-ink-muted hover:text-ink dark:border-rule-dark dark:text-chalk-muted dark:hover:text-chalk"
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        {repoOptions.length > 1 && (
          <div className="flex items-center gap-1.5">
            <label
              htmlFor="pulse-repo-filter"
              className="text-xs text-ink-muted dark:text-chalk-muted"
            >
              Repo
            </label>
            <select
              id="pulse-repo-filter"
              value={effectiveRepoFilter}
              onChange={(e) => setRepoFilter(e.target.value)}
              className="h-8 rounded-md border border-rule bg-paper px-2 font-mono text-xs text-ink dark:border-rule-dark dark:bg-charcoal dark:text-chalk"
            >
              <option value="all">all ({pulse.length})</option>
              {repoOptions.map((r) => (
                <option key={r.name} value={r.name}>
                  {r.name} ({r.count})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {selectedDate && !hasExactDateMatches && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-rule bg-paper-subtle/60 px-3 py-2 text-xs text-ink-muted dark:border-rule-dark dark:bg-charcoal-subtle/60 dark:text-chalk-muted">
          <span>
            No public events in the latest {pulse.length}-item feed for{" "}
            <span className="font-mono text-ink dark:text-chalk">
              {selectedDate}
            </span>
            ; showing latest activity instead.
          </span>
          {onClearDate && (
            <button
              type="button"
              onClick={onClearDate}
              className="editorial-link font-mono text-ink dark:text-chalk"
            >
              Clear
            </button>
          )}
        </div>
      )}

      {/* Timeline list */}
      {filteredPulse.length === 0 ? (
        <p className="rounded-lg border border-rule py-8 text-center text-sm text-ink-muted dark:border-rule-dark dark:text-chalk-muted">
          No matching activity for this filter.
        </p>
      ) : (
        <ol className="divide-y divide-rule border-y border-rule dark:divide-rule-dark dark:border-rule-dark">
          {filteredPulse.map((item) => {
            const isExpanded = expandedId === item.id;
            const hasStats =
              item.stats &&
              item.stats.additions !== null &&
              item.stats.deletions !== null;

            return (
              <li key={item.id} className="py-3.5">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <TypeBadge item={item} />
                      <a
                        href={item.repoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono text-xs text-ink-muted hover:text-ink dark:text-chalk-muted dark:hover:text-chalk"
                      >
                        {item.repoShort}
                      </a>
                      {item.branch && (
                        <span className="font-mono text-[11px] text-ink-muted/70 dark:text-chalk-muted/70">
                          @{item.branch}
                        </span>
                      )}
                      {item.language && (
                        <span className="font-mono text-[11px] text-ink-muted/70 dark:text-chalk-muted/70">
                          · {item.language}
                        </span>
                      )}
                    </div>

                    <p className="text-[14.5px] font-medium leading-snug text-ink dark:text-chalk">
                      {item.title}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end sm:gap-1.5">
                    <time
                      dateTime={item.date}
                      title={formatWibDateTime(item.date)}
                      className="font-mono text-xs text-ink-muted dark:text-chalk-muted"
                    >
                      {formatRelativeTime(item.date)}
                    </time>

                    <div className="flex items-center gap-2">
                      {hasStats && (
                        <span className="font-mono text-[11px]">
                          <span className="text-emerald-700 dark:text-emerald-400">
                            +{item.stats.additions}
                          </span>{" "}
                          <span className="text-red-700 dark:text-red-400">
                            -{item.stats.deletions}
                          </span>
                        </span>
                      )}

                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() =>
                          setExpandedId(isExpanded ? null : item.id)
                        }
                        className="font-mono text-[11px] text-ink-muted hover:text-ink dark:text-chalk-muted dark:hover:text-chalk"
                      >
                        {isExpanded ? "Hide" : "Inspect"}
                      </button>
                    </div>
                  </div>
                </div>

                {isExpanded && (
                  <div className="mt-3 space-y-2.5 rounded-md border border-rule bg-paper-subtle/60 p-3 text-xs dark:border-rule-dark dark:bg-charcoal-subtle/60">
                    {item.body && (
                      <p className="whitespace-pre-line leading-relaxed text-ink/90 dark:text-chalk/90">
                        {item.body}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-ink-muted dark:text-chalk-muted">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span>{formatWibDateTime(item.date)}</span>
                        {item.stats?.changedFiles != null && (
                          <span>
                            {item.stats.changedFiles} file
                            {item.stats.changedFiles === 1 ? "" : "s"} changed
                          </span>
                        )}
                        {item.author && <span>by {item.author}</span>}
                      </div>

                      <div className="flex items-center gap-3">
                        {item.fullSha && (
                          <button
                            type="button"
                            onClick={() => handleCopySha(item.fullSha)}
                            className="editorial-link text-ink dark:text-chalk"
                          >
                            {copiedSha === item.fullSha
                              ? "Copied SHA"
                              : `Copy ${item.sha}`}
                          </button>
                        )}
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="editorial-link text-ink dark:text-chalk"
                        >
                          Open on GitHub ↗
                        </a>
                      </div>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
