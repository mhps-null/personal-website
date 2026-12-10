# Playground Worker

Cloudflare Worker powering live integrations for `/playground` (`https://playground-worker.mhps-null.workers.dev`).

## Endpoints

- `GET /health` — Service status (`GITHUB_TOKEN`, `PLAYGROUND_DB`, `TURNSTILE_SECRET` bindings).
- `GET /api/github/telemetry` — Cached GitHub GraphQL telemetry (`PLAYGROUND_KV`, 5-minute TTL, stale-while-error fallback). Pass `?refresh=1` to bypass cache (60-second global cooldown).
- `GET /api/guestbook` — Reads guestbook notes (`?sort=latest|top`) and upvote counts from Cloudflare D1 (`playground-db`).
- `POST /api/guestbook` — Verifies Cloudflare Turnstile (`siteverify`), enforces KV rate limiting, and persists a guestbook note into D1.
- `POST /api/guestbook/upvote` — Toggles a visitor upvote (`▲`) on a guestbook entry with D1 deduplication.

## Secrets

- `GITHUB_TOKEN`: Read-only GitHub PAT (`read:user`, plus `repo` if private contributions are counted anonymously).
- `TURNSTILE_SECRET`: Secret key for the `mharisputras-guestbook` Turnstile widget (never committed to git).

## D1 Schema

Initialize or inspect using [schema.sql](./schema.sql):

```bash
npx wrangler d1 execute playground-db --remote --file=./schema.sql
```
