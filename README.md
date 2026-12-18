# Alcovia assistant tools

## Run

Requires Bun 1.4 or newer. No database or environment variables are needed.

```sh
bun run start
```

This starts the Hono API on port `3000` (`PORT` overrides it). Build the optional Vite playground separately with `bun run build`, then open `http://localhost:3000/`. Run checks with `bun test` and `bun run typecheck`.

For UI development, run `bun run dev:api` and `bun run dev:ui` in separate terminals; Vite proxies API requests to Hono.

## Data findings and decisions

- Use `meta.json` as the clock. `S006` is marked scheduled despite starting in the past; upcoming sessions require scheduled status and a future start. Duplicate `S057` is returned once.
- Never return `internal_note`: `S010` contains planted instruction-like text, while `S012` contains a private coach observation. Session output contains only family-safe summaries.
- `progress_logs.json` uses `st003` once; IDs are normalized when matching. `ST011` has a padded lowercase name, which is trimmed and case-folded for search.
- `ST015` has no roadmap, so the tool returns `not_found` rather than guessing. FAQ pairs `F002`/`F017` and `F003`/`F018` conflict; matching answers prefer the newest update. Internal FAQs are coach-only.
- Parent/teen/coach access follows the dataset links. Successful actions append to `actions_log.jsonl`; refused actions do not. Rescheduling updates later calls and refuses past, cancelled, invalid, overlapping, under-12-hour-notice bookings, and a student's fourth monthly reschedule. Reset reloads source JSON and clears the log.

The assignment provides synthetic JSON and does not require persistence across server restarts, so Postgres, Prisma, Docker, and model integration are intentionally omitted. Caller identity is accepted in the request as the brief specifies; this is not a login system. The playground is for local review only.
