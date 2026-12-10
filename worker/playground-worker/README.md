# Playground Worker

Cloudflare Worker powering live integrations for `/playground` (`https://playground-worker.mhps-null.workers.dev`).

## Endpoints

- `GET /health` — Service status & whether `GITHUB_TOKEN` is configured.
- `GET /api/github/telemetry` — Cached GitHub GraphQL telemetry (`PLAYGROUND_KV`, 5-minute TTL, stale-while-error fallback). Pass `?refresh=1` to bypass cache (60-second global cooldown).

## Adding `GITHUB_TOKEN` (Required for 365-day heatmap & private count)

Create a **read-only** GitHub Personal Access Token:
- Classic PAT scopes: `read:user` (plus `repo` only if you want private contribution counts included anonymously in totals — private repo names/commits are never queried or returned).
- Or via **Cloudflare Dashboard**: **Workers & Pages → `playground-worker` → Settings → Variables and Secrets → Add** (`Secret`, name: `GITHUB_TOKEN`).
- Or via Wrangler CLI inside this `worker/playground-worker/` directory:

```bash
npx wrangler secret put GITHUB_TOKEN
```
