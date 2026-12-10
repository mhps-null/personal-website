import { useCallback, useEffect, useState } from "react";
import TurnstileWidget from "./TurnstileWidget";
import {
  fetchGuestbookEntries,
  isProductionTurnstileHost,
  postGuestbookEntry,
  toggleGuestbookUpvote,
} from "../../services/guestbookApi";
import {
  formatRelativeTime,
  formatWibDateTime,
} from "../../services/githubTelemetry";

const VOTED_STORAGE_KEY = "guestbook_voted_ids";

function readLocalVotedSet() {
  try {
    const raw = localStorage.getItem(VOTED_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function writeLocalVotedSet(set) {
  try {
    localStorage.setItem(VOTED_STORAGE_KEY, JSON.stringify(Array.from(set)));
  } catch {
    // Ignore storage errors
  }
}

export default function GuestbookSection() {
  const [sort, setSort] = useState("latest");
  const [entries, setEntries] = useState([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [dbMeta, setDbMeta] = useState(null);
  const [listStatus, setListStatus] = useState("loading");
  const [listError, setListError] = useState(null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [pendingUpvoteId, setPendingUpvoteId] = useState(null);
  const [upvoteError, setUpvoteError] = useState(null);

  const [form, setForm] = useState({
    name: "",
    handle: "",
    website: "",
    message: "",
  });
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetSignal, setTurnstileResetSignal] = useState(0);
  const [submitState, setSubmitState] = useState("idle");
  const [submitError, setSubmitError] = useState(null);

  const isProdHost = isProductionTurnstileHost();

  const mergeLocalVotes = (items) => {
    const localSet = readLocalVotedSet();
    return items.map((entry) => ({
      ...entry,
      upvotes: entry.upvotes ?? 0,
      voted: Boolean(entry.voted || localSet.has(entry.id)),
    }));
  };

  const loadInitial = useCallback(
    async (signal) => {
      setListStatus("loading");
      setListError(null);
      try {
        const res = await fetchGuestbookEntries({
          sort,
          limit: 24,
          offset: 0,
          signal,
        });
        setEntries(mergeLocalVotes(res.entries || []));
        setTotal(res.total ?? (res.entries || []).length);
        setHasMore(Boolean(res.hasMore));
        setDbMeta(res.meta || null);
        setListStatus("ready");
      } catch (err) {
        if (err?.name === "AbortError") return;
        setListError(
          err instanceof Error ? err.message : "Failed to load entries"
        );
        setListStatus("error");
      }
    },
    [sort]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadInitial(controller.signal);
    return () => controller.abort();
  }, [loadInitial]);

  const handleLoadMore = async () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    try {
      const res = await fetchGuestbookEntries({
        sort,
        limit: 24,
        offset: entries.length,
      });
      setEntries((prev) => [...prev, ...mergeLocalVotes(res.entries || [])]);
      setTotal(res.total ?? total);
      setHasMore(Boolean(res.hasMore));
    } catch {
      // Keep existing list visible
    } finally {
      setIsLoadingMore(false);
    }
  };

  const handleUpvote = async (entryId) => {
    if (pendingUpvoteId === entryId) return;
    setUpvoteError(null);

    const target = entries.find((e) => e.id === entryId);
    if (!target) return;

    const optimisticVoted = !target.voted;
    const optimisticUpvotes = Math.max(
      0,
      (target.upvotes ?? 0) + (optimisticVoted ? 1 : -1)
    );

    setEntries((prev) =>
      prev.map((e) =>
        e.id === entryId
          ? { ...e, voted: optimisticVoted, upvotes: optimisticUpvotes }
          : e
      )
    );
    setPendingUpvoteId(entryId);

    try {
      const res = await toggleGuestbookUpvote(entryId);
      const localSet = readLocalVotedSet();
      if (res.voted) {
        localSet.add(entryId);
      } else {
        localSet.delete(entryId);
      }
      writeLocalVotedSet(localSet);

      setEntries((prev) =>
        prev.map((e) =>
          e.id === entryId
            ? { ...e, voted: Boolean(res.voted), upvotes: res.upvotes ?? 0 }
            : e
        )
      );
    } catch (err) {
      setEntries((prev) =>
        prev.map((e) =>
          e.id === entryId
            ? { ...e, voted: target.voted, upvotes: target.upvotes }
            : e
        )
      );
      setUpvoteError(
        err instanceof Error ? err.message : "Could not update upvote"
      );
    } finally {
      setPendingUpvoteId(null);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (submitState === "error" || submitState === "success") {
      setSubmitState("idle");
      setSubmitError(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitState === "submitting") return;

    if (!turnstileToken) {
      setSubmitState("error");
      setSubmitError("Please complete the Turnstile verification first.");
      return;
    }

    setSubmitState("submitting");
    setSubmitError(null);

    try {
      const res = await postGuestbookEntry({
        name: form.name,
        handle: form.handle,
        website: form.website,
        message: form.message,
        turnstileToken,
      });

      if (res.entry) {
        setEntries((prev) => [res.entry, ...prev]);
        setTotal((prev) => prev + 1);
      }
      if (res.meta) {
        setDbMeta(res.meta);
      }
      setForm({ name: "", handle: "", website: "", message: "" });
      setSubmitState("success");
    } catch (err) {
      setSubmitState("error");
      setSubmitError(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setTurnstileResetSignal((n) => n + 1);
    }
  };

  return (
    <div className="space-y-14">
      {/* Section 1: Sign Note */}
      <section className="grid grid-cols-1 gap-6 border-t border-rule pt-10 dark:border-rule-dark md:grid-cols-[190px_1fr] md:gap-10">
        <div className="space-y-1.5">
          <h2 className="text-sm font-medium text-ink dark:text-chalk">
            Sign Note
          </h2>
          <p className="text-xs leading-relaxed text-ink-muted dark:text-chalk-muted">
            Stored persistently in Cloudflare D1 SQLite and protected by Turnstile.
          </p>
          {dbMeta && (
            <p className="pt-1 font-mono text-[11px] text-ink-muted dark:text-chalk-muted">
              d1 · {dbMeta.region || "edge"}
              {dbMeta.durationMs != null ? ` · ${dbMeta.durationMs}ms` : ""}
            </p>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          aria-label="Sign the D1 guestbook"
          className="min-w-0 max-w-[65ch] space-y-4 rounded-lg border border-rule bg-paper-subtle/40 p-5 dark:border-rule-dark dark:bg-charcoal-subtle/40"
        >
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="space-y-1">
              <label
                htmlFor="gb-name"
                className="block text-xs text-ink-muted dark:text-chalk-muted"
              >
                Name *
              </label>
              <input
                id="gb-name"
                name="name"
                type="text"
                required
                maxLength={60}
                value={form.name}
                onChange={handleChange}
                placeholder="Your name"
                autoComplete="name"
                className="h-9 w-full rounded-md border border-rule bg-paper px-3 text-base sm:text-sm text-ink placeholder:text-ink-muted/50 focus:border-ink-muted dark:border-rule-dark dark:bg-charcoal dark:text-chalk dark:placeholder:text-chalk-muted/45 dark:focus:border-chalk-muted"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="gb-handle"
                className="block text-xs text-ink-muted dark:text-chalk-muted"
              >
                Handle / Tag
              </label>
              <input
                id="gb-handle"
                name="handle"
                type="text"
                maxLength={40}
                value={form.handle}
                onChange={handleChange}
                placeholder="@github or ITB"
                className="h-9 w-full rounded-md border border-rule bg-paper px-3 text-base sm:text-sm text-ink placeholder:text-ink-muted/50 focus:border-ink-muted dark:border-rule-dark dark:bg-charcoal dark:text-chalk dark:placeholder:text-chalk-muted/45 dark:focus:border-chalk-muted"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="gb-website"
              className="block text-xs text-ink-muted dark:text-chalk-muted"
            >
              Website (optional)
            </label>
            <input
              id="gb-website"
              name="website"
              type="text"
              maxLength={180}
              value={form.website}
              onChange={handleChange}
              placeholder="https://yoursite.com"
              autoCapitalize="none"
              spellCheck="false"
              className="h-9 w-full rounded-md border border-rule bg-paper px-3 text-base sm:text-sm text-ink placeholder:text-ink-muted/50 focus:border-ink-muted dark:border-rule-dark dark:bg-charcoal dark:text-chalk dark:placeholder:text-chalk-muted/45 dark:focus:border-chalk-muted"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label
                htmlFor="gb-message"
                className="block text-xs text-ink-muted dark:text-chalk-muted"
              >
                Message *
              </label>
              <span className="font-mono text-[11px] text-ink-muted/80 dark:text-chalk-muted/75">
                {form.message.length}/280
              </span>
            </div>
            <textarea
              id="gb-message"
              name="message"
              required
              maxLength={280}
              rows={3}
              value={form.message}
              onChange={handleChange}
              placeholder="Leave a note, feedback, or say hi..."
              className="w-full resize-y rounded-md border border-rule bg-paper px-3 py-2 text-base sm:text-sm text-ink placeholder:text-ink-muted/50 focus:border-ink-muted dark:border-rule-dark dark:bg-charcoal dark:text-chalk dark:placeholder:text-chalk-muted/45 dark:focus:border-chalk-muted"
            />
          </div>

          <div className="flex flex-col gap-3 border-t border-rule pt-4 dark:border-rule-dark sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <TurnstileWidget
                onTokenChange={setTurnstileToken}
                resetSignal={turnstileResetSignal}
              />
              {!isProdHost && (
                <p className="font-mono text-[10.5px] text-ink-muted dark:text-chalk-muted">
                  Local dev host: live reads work; Turnstile posting is locked to{" "}
                  <code className="text-ink dark:text-chalk">
                    mhps-null.vercel.app
                  </code>{" "}
                  / <code className="text-ink dark:text-chalk">mhps.my.id</code>.
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitState === "submitting"}
              className="inline-flex h-9 shrink-0 items-center justify-center rounded-md bg-ink px-4 text-xs font-medium text-paper hover:opacity-85 disabled:opacity-50 dark:bg-chalk dark:text-charcoal"
            >
              {submitState === "submitting" ? "Signing…" : "Sign guestbook"}
            </button>
          </div>

          {submitState === "success" && (
            <p
              role="status"
              aria-live="polite"
              className="text-xs text-emerald-700 dark:text-emerald-400"
            >
              Signed! Your note was saved to Cloudflare D1.
            </p>
          )}
          {submitState === "error" && submitError && (
            <p
              role="alert"
              className="text-xs text-red-700 dark:text-red-400"
            >
              {submitError}
            </p>
          )}
        </form>
      </section>

      {/* Section 2: Guestbook Wall */}
      <section className="grid grid-cols-1 gap-6 border-t border-rule pt-10 dark:border-rule-dark md:grid-cols-[190px_1fr] md:gap-10">
        <div className="space-y-2.5">
          <div className="space-y-1">
            <h2 className="text-sm font-medium text-ink dark:text-chalk">
              Entries
            </h2>
            <p className="font-mono text-xs text-ink-muted dark:text-chalk-muted">
              {listStatus === "loading" ? "loading…" : `${total} signed`}
            </p>
          </div>

          <div className="flex w-fit items-center gap-1 rounded-md border border-rule p-0.5 dark:border-rule-dark">
            {[
              { id: "latest", label: "Latest" },
              { id: "top", label: "Top" },
            ].map((opt) => {
              const active = sort === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSort(opt.id)}
                  className={`rounded px-2 py-0.5 font-mono text-[11px] ${
                    active
                      ? "bg-ink text-paper dark:bg-chalk dark:text-charcoal"
                      : "text-ink-muted hover:text-ink dark:text-chalk-muted dark:hover:text-chalk"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => loadInitial()}
            className="editorial-link block font-mono text-[11px] text-ink dark:text-chalk"
          >
            Refresh
          </button>
        </div>

        <div className="min-w-0 max-w-[65ch] space-y-3">
          {upvoteError && (
            <p role="alert" className="text-xs text-red-700 dark:text-red-400">
              {upvoteError}
            </p>
          )}

          {listStatus === "loading" ? (
            <div className="space-y-3">
              <div className="h-20 animate-pulse rounded-lg border border-rule bg-paper-subtle/60 dark:border-rule-dark dark:bg-charcoal-subtle/60" />
              <div className="h-20 animate-pulse rounded-lg border border-rule bg-paper-subtle/60 dark:border-rule-dark dark:bg-charcoal-subtle/60" />
            </div>
          ) : listStatus === "error" ? (
            <div className="rounded-lg border border-rule p-5 text-xs text-red-700 dark:border-rule-dark dark:text-red-400">
              {listError}
            </div>
          ) : entries.length === 0 ? (
            <div className="rounded-lg border border-dashed border-rule p-8 text-center text-sm text-ink-muted dark:border-rule-dark dark:text-chalk-muted">
              No entries yet — leave the first note above.
            </div>
          ) : (
            <div className="space-y-4">
              <ol className="divide-y divide-rule border-y border-rule dark:divide-rule-dark dark:border-rule-dark">
                {entries.map((entry) => (
                  <li key={entry.id} className="space-y-2 py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span className="text-sm font-medium text-ink dark:text-chalk">
                          {entry.name}
                        </span>
                        {entry.handle && (
                          <span className="font-mono text-[11px] text-ink-muted dark:text-chalk-muted">
                            {entry.handle}
                          </span>
                        )}
                        {entry.website && (
                          <a
                            href={entry.website}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="editorial-link font-mono text-[11px] text-ink-muted hover:text-ink dark:text-chalk-muted dark:hover:text-chalk"
                          >
                            site ↗
                          </a>
                        )}
                        <time
                          dateTime={entry.created_at}
                          title={formatWibDateTime(entry.created_at)}
                          className="font-mono text-[11px] text-ink-muted/80 dark:text-chalk-muted/75"
                        >
                          · {formatRelativeTime(entry.created_at)}
                        </time>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleUpvote(entry.id)}
                        disabled={pendingUpvoteId === entry.id}
                        aria-pressed={Boolean(entry.voted)}
                        aria-label={`Upvote note by ${entry.name} (${entry.upvotes ?? 0})`}
                        className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-md border px-2 font-mono text-[11px] ${
                          entry.voted
                            ? "border-ink bg-ink text-paper dark:border-chalk dark:bg-chalk dark:text-charcoal"
                            : "border-rule bg-paper-subtle/50 text-ink-muted hover:border-ink-muted hover:text-ink dark:border-rule-dark dark:bg-charcoal-subtle/50 dark:text-chalk-muted dark:hover:border-chalk-muted dark:hover:text-chalk"
                        }`}
                      >
                        <span aria-hidden="true" className="text-[9px]">
                          ▲
                        </span>
                        <span>{entry.upvotes ?? 0}</span>
                      </button>
                    </div>

                    <p className="whitespace-pre-wrap break-words text-[14.5px] leading-relaxed text-ink/90 dark:text-chalk/90">
                      {entry.message}
                    </p>
                  </li>
                ))}
              </ol>

              {hasMore && (
                <button
                  type="button"
                  onClick={handleLoadMore}
                  disabled={isLoadingMore}
                  className="inline-flex h-8 items-center rounded-md border border-rule px-3 font-mono text-xs text-ink-muted hover:text-ink disabled:opacity-50 dark:border-rule-dark dark:text-chalk-muted dark:hover:text-chalk"
                >
                  {isLoadingMore ? "Loading…" : "Load older notes"}
                </button>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
