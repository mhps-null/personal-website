export const AI_ASK_ENDPOINT =
  "https://playground-worker.mhps-null.workers.dev/api/ai/ask";

export const SUGGESTED_PROMPTS = [
  {
    label: "Low-level & systems",
    prompt: "What software and low-level systems projects has Haris built?",
  },
  {
    label: "Custom PC specs",
    prompt:
      "Apa saja spesifikasi lengkap Custom PC Haris dan workload utamanya?",
  },
  {
    label: "WIB availability",
    prompt: "Kapan Haris senggang hari ini dan besok (WIB) untuk diskusi?",
  },
  {
    label: "Recent activity",
    prompt:
      "What has Haris been working on recently on GitHub and listening to?",
  },
];

export async function askHarisPortfolio({
  question,
  history = [],
  signal,
} = {}) {
  const res = await fetch(AI_ASK_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, history }),
    signal,
  });

  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.answer) {
    throw new Error(
      json?.error || `Failed to get AI response (${res.status})`
    );
  }
  return json;
}
