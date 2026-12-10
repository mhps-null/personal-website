# Playground Worker

Cloudflare Worker powering live integrations for `/playground` (`https://playground-worker.mhps-null.workers.dev`).

## Endpoints

- `GET /health` — Service status (`GITHUB_TOKEN`, `PLAYGROUND_DB`, `TURNSTILE_SECRET` bindings).
- `GET /api/github/telemetry` — Cached GitHub GraphQL telemetry (`PLAYGROUND_KV`, 5-minute TTL, stale-while-error fallback). Pass `?refresh=1` to bypass cache (60-second global cooldown).
- `GET /api/guestbook` — Reads guestbook notes (`?sort=latest|top`) and upvote counts from Cloudflare D1 (`playground-db`).
- `POST /api/guestbook` — Verifies Cloudflare Turnstile (`siteverify`), enforces KV rate limiting, and persists a guestbook note into D1.
- `POST /api/guestbook/upvote` — Toggles a visitor upvote (`▲`) on a guestbook entry with D1 deduplication.
- `GET /api/now` — Aggregates Discord live presence (Lanyard), YouTube Music public rotation playlist (YouTube Data API v3), and Steam activity/playtime with 60s KV caching.
- `POST /api/ai/ask` — Portfolio Q&A assistant using Cloudflare Workers AI (`env.AI` binding) grounded on Haris's projects/specs, cached GitHub & Now Feed data, and live Google Calendar availability, protected by KV rate limiting.

## Secrets

- `GITHUB_TOKEN`: Read-only GitHub PAT (`read:user`, plus `repo` if private contributions are counted anonymously).
- `TURNSTILE_SECRET`: Secret key for the `mharisputras-guestbook` Turnstile widget (never committed to git).
- `STEAM_API_KEY` *(optional for `#03 now-feed`)*: Steam Web API key from `steamcommunity.com/dev/apikey` (pair with `STEAM_ID` var).
- `YOUTUBE_API_KEY` *(optional for `#03 now-feed`)*: Google Cloud API key restricted to YouTube Data API v3 (pair with `YOUTUBE_PLAYLIST_ID` var).

## D1 Schema

Initialize or inspect using [schema.sql](./schema.sql):

```bash
npx wrangler d1 execute playground-db --remote --file=./schema.sql
```
