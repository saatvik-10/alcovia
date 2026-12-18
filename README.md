# Alcovia Assistant Tools

A privacy-focused assistant tool service for teens, parents, and coaches. Built with Bun, TypeScript, Hono, and the assignment's synthetic JSON dataset.

<p align="center">
  <img src="client/public/tool-bench-preview.png" alt="Tool Bench playground showing an unauthorized request blocked" width="560" />
</p>

## Run

Requires Bun 1.4 or newer.

```sh
bun install
bun run start
```

The API listens on port `3000` (`PORT` overrides it). Build the optional playground with `bun run build`, then open `http://localhost:3000/`. For UI development, run `bun run dev:api` and `bun run dev:ui` separately.

## API and checks

`GET /tools` returns eight tool schemas. `POST /tools/{tool_name}` calls a tool. `POST /reset` restores source data and clears the action log. Run `bun test` and `bun run typecheck` for checks.

```mermaid
flowchart LR
  Caller --> Routes[Hono routes] --> Controllers --> Service[Tool service]
  Service <--> Data[(JSON dataset)]
  Service --> Log[(Action log)]
  Service --> Controllers --> Caller
```

## Data and safety decisions

- Use `meta.json` as the clock. `S006` is scheduled but in the past; duplicate `S057` is returned once.
- Never return `internal_note`; internal FAQs are coach-only. For duplicate FAQ questions, the newest update supersedes older answers.
- Student access follows parent and coach links. Missing roadmaps return `not_found` rather than a guess.
- Rescheduling requires 12 hours' notice, allows at most three successful changes per student per calendar month, and rejects overlaps. Refused actions are not logged.
- Caller identity is supplied as the brief specifies; there is no authentication layer. Session changes are in memory; action records append to `actions_log.jsonl`. No database or model integration is required.
