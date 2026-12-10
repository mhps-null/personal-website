import { useEffect, useRef, useState } from "react";
import {
  askHarisPortfolio,
  SUGGESTED_PROMPTS,
} from "../../services/askHarisApi";

const INLINE_TOKEN_REGEX = /(https?:\/\/[^\s)<>]+|\*\*[^*\n]+\*\*|`[^`\n]+`)/g;

function renderInlineTokens(text) {
  const parts = String(text || "").split(INLINE_TOKEN_REGEX);
  return parts.map((part, i) => {
    if (!part) return null;
    if (/^https?:\/\//.test(part)) {
      const cleanUrl = part.replace(/[.,;:!?]+$/, "");
      const trailing = part.slice(cleanUrl.length);
      return (
        <span key={`u-${i}`}>
          <a
            href={cleanUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="editorial-link [overflow-wrap:anywhere] font-mono text-[12px] text-ink dark:text-chalk"
          >
            {cleanUrl}
          </a>
          {trailing}
        </span>
      );
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={`b-${i}`} className="font-medium text-ink dark:text-chalk">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={`c-${i}`}
          className="rounded border border-rule bg-paper-subtle px-1 py-0.5 font-mono text-[12px] text-ink dark:border-rule-dark dark:bg-charcoal-subtle dark:text-chalk"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={`t-${i}`}>{part}</span>;
  });
}

function renderTextWithLinks(text) {
  const lines = String(text || "")
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  const blocks = [];
  let currentBullets = [];

  const flushBullets = () => {
    if (currentBullets.length === 0) return;
    blocks.push({ type: "list", items: currentBullets });
    currentBullets = [];
  };

  for (const line of lines) {
    if (/^[-*]\s+/.test(line)) {
      currentBullets.push(line.replace(/^[-*]\s+/, ""));
    } else {
      flushBullets();
      blocks.push({ type: "p", text: line });
    }
  }
  flushBullets();

  return blocks.map((block, bIdx) => {
    if (block.type === "list") {
      return (
        <ul key={`list-${bIdx}`} className="space-y-1.5 pl-4 text-sm leading-relaxed">
          {block.items.map((item, idx) => (
            <li key={`li-${idx}`} className="list-disc marker:text-ink-muted dark:marker:text-chalk-muted">
              {renderInlineTokens(item)}
            </li>
          ))}
        </ul>
      );
    }
    return (
      <p key={`p-${bIdx}`} className="leading-relaxed">
        {renderInlineTokens(block.text)}
      </p>
    );
  });
}

export default function AskHarisSection() {
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState(null);
  const [lastMeta, setLastMeta] = useState(null);
  const abortRef = useRef(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const submitQuestion = async (rawPrompt) => {
    const trimmed = String(rawPrompt ?? question)
      .replace(/\s+/g, " ")
      .trim();
    if (!trimmed || isSending) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const priorHistory = messages.slice(-6).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const userMsg = {
      id: `u-${Date.now()}`,
      role: "user",
      content: trimmed,
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!rawPrompt) {
      setQuestion("");
    }
    setError(null);
    setIsSending(true);

    try {
      const res = await askHarisPortfolio({
        question: trimmed,
        history: priorHistory,
        signal: controller.signal,
      });

      const assistantMsg = {
        id: `a-${Date.now()}`,
        role: "assistant",
        content: res.answer,
        meta: res.meta || null,
      };

      setMessages((prev) => [...prev, assistantMsg]);
      if (res.meta) {
        setLastMeta(res.meta);
      }
    } catch (err) {
      if (err?.name === "AbortError") return;
      setError(
        err instanceof Error ? err.message : "Failed to reach Workers AI"
      );
    } finally {
      if (abortRef.current === controller) {
        setIsSending(false);
      }
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    submitQuestion();
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submitQuestion();
    }
  };

  const handleClear = () => {
    abortRef.current?.abort();
    setMessages([]);
    setError(null);
    setIsSending(false);
  };

  const contextFlags = lastMeta?.contextSources || null;

  return (
    <div className="space-y-12">
      <section className="grid grid-cols-1 gap-6 border-t border-rule pt-10 dark:border-rule-dark md:grid-cols-[190px_1fr] md:gap-10">
        <div className="space-y-3">
          <div className="space-y-1.5">
            <h2 className="text-sm font-medium text-ink dark:text-chalk">
              Ask Assistant
            </h2>
            <p className="text-xs leading-relaxed text-ink-muted dark:text-chalk-muted">
              Cloudflare Workers AI grounded on Haris&apos;s portfolio, cached
              GitHub &amp; Now Feed state, and live Google Calendar availability.
            </p>
          </div>

          <div className="space-y-2 border-t border-rule pt-3 font-mono text-[10.5px] text-ink-muted dark:border-rule-dark dark:text-chalk-muted">
            <p className="truncate text-ink dark:text-chalk">
              gemma-sea-lion-v4-27b-it
            </p>
            <div className="flex flex-wrap gap-1">
              {[
                { key: "staticProfile", label: "profile" },
                { key: "githubKv", label: "github kv" },
                { key: "nowKv", label: "now kv" },
                { key: "calendarLive", label: "calendar rpc" },
              ].map((src) => {
                const isActive = contextFlags ? Boolean(contextFlags[src.key]) : true;
                return (
                  <span
                    key={src.key}
                    className={`rounded border px-1.5 py-0.5 ${
                      isActive
                        ? "border-rule bg-paper-subtle text-ink dark:border-rule-dark dark:bg-charcoal-subtle dark:text-chalk"
                        : "border-rule/50 opacity-45 dark:border-rule-dark/50"
                    }`}
                  >
                    {src.label}
                  </span>
                );
              })}
            </div>

            {lastMeta && (
              <p className="pt-1">
                {lastMeta.durationMs != null ? `${lastMeta.durationMs}ms` : ""}
                {lastMeta.neurons != null ? ` · ${lastMeta.neurons} neurons` : ""}
                {lastMeta.remainingInWindow != null
                  ? ` · ${lastMeta.remainingInWindow} left/10m`
                  : ""}
              </p>
            )}
          </div>
        </div>

        <div className="min-w-0 max-w-[65ch] space-y-5">
          {/* Conversation or starter prompts */}
          {messages.length === 0 ? (
            <div className="space-y-4 rounded-lg border border-rule bg-paper-subtle/30 p-5 dark:border-rule-dark dark:bg-charcoal-subtle/30">
              <div className="space-y-1">
                <p className="text-sm font-medium text-ink dark:text-chalk">
                  Ask in English or Bahasa Indonesia
                </p>
                <p className="text-xs leading-relaxed text-ink-muted dark:text-chalk-muted">
                  Try asking about Haris&apos;s systems projects, AM5 PC build specs,
                  recent GitHub commits, or free meeting slots in WIB today and
                  tomorrow.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {SUGGESTED_PROMPTS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    disabled={isSending}
                    onClick={() => submitQuestion(item.prompt)}
                    className="group rounded-md border border-rule bg-paper p-3 text-left transition-colors hover:border-ink-muted disabled:opacity-50 dark:border-rule-dark dark:bg-charcoal dark:hover:border-chalk-muted"
                  >
                    <span className="block font-mono text-[10.5px] uppercase tracking-wider text-ink-muted dark:text-chalk-muted">
                      {item.label}
                    </span>
                    <span className="mt-1 block text-xs leading-snug text-ink group-hover:underline underline-offset-4 dark:text-chalk">
                      {item.prompt}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3" aria-live="polite">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded-lg border p-4 ${
                    msg.role === "user"
                      ? "border-rule bg-paper dark:border-rule-dark dark:bg-charcoal"
                      : "border-rule bg-paper-subtle/40 dark:border-rule-dark dark:bg-charcoal-subtle/40"
                  }`}
                >
                  <div className="mb-2 flex items-center justify-between gap-2 font-mono text-[10.5px] uppercase tracking-wider text-ink-muted dark:text-chalk-muted">
                    <span>{msg.role === "user" ? "Question" : "Assistant"}</span>
                    {msg.role === "assistant" && msg.meta?.durationMs != null && (
                      <span>{msg.meta.durationMs}ms</span>
                    )}
                  </div>
                  <div className="space-y-2.5 text-sm text-ink dark:text-chalk">
                    {renderTextWithLinks(msg.content)}
                  </div>
                </div>
              ))}

              {isSending && (
                <div className="rounded-lg border border-rule bg-paper-subtle/30 p-4 dark:border-rule-dark dark:bg-charcoal-subtle/30">
                  <div className="flex items-center gap-2 font-mono text-[11px] text-ink-muted dark:text-chalk-muted">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
                    <span>Running inference on Cloudflare Workers AI...</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-md border border-rule bg-paper-subtle/60 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rule-dark dark:bg-charcoal-subtle/60 dark:text-rose-400"
            >
              {error}
            </div>
          )}

          {/* Composer */}
          <form
            onSubmit={handleSubmit}
            aria-label="Ask Haris portfolio assistant"
            className="space-y-3 rounded-lg border border-rule bg-paper-subtle/30 p-4 dark:border-rule-dark dark:bg-charcoal-subtle/30"
          >
            <div className="space-y-1.5">
              <label htmlFor="ai-question-input" className="sr-only">
                Question for Haris portfolio assistant
              </label>
              <textarea
                id="ai-question-input"
                name="question"
                rows={2}
                maxLength={500}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask about projects, tech stack, PC specs, or WIB schedule..."
                className="w-full resize-none rounded-md border border-rule bg-paper px-3 py-2 text-base sm:text-sm text-ink placeholder:text-ink-muted/55 focus:border-ink-muted dark:border-rule-dark dark:bg-charcoal dark:text-chalk dark:placeholder:text-chalk-muted/45 dark:focus:border-chalk-muted"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 font-mono text-[10.5px] text-ink-muted dark:text-chalk-muted">
                <span>{question.length}/500</span>
                <span className="hidden sm:inline">·</span>
                <span className="hidden sm:inline">Enter to ask · Shift+Enter newline</span>
              </div>

              <div className="flex items-center gap-2 font-mono text-[11px]">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClear}
                    className="rounded border border-rule bg-paper px-2.5 py-1.5 text-ink-muted hover:border-ink-muted hover:text-ink dark:border-rule-dark dark:bg-charcoal dark:text-chalk-muted dark:hover:border-chalk-muted dark:hover:text-chalk"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="submit"
                  disabled={isSending || !question.trim()}
                  className="rounded border border-ink bg-ink px-3 py-1.5 text-paper transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45 dark:border-chalk dark:bg-chalk dark:text-charcoal"
                >
                  {isSending ? "Asking..." : "Ask ↵"}
                </button>
              </div>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}
