# 67labs

67labs is an AI event-ops command center for hackathon organizers. It helps teams plan a hackathon, prepare approval-gated logistics, import attendees, form teams, route participants to sponsor tracks, generate judge packets, and draft post-event communications.

Live demo: https://67labs.shipit.systems

The submitted application lives in [`app`](app/).

## Submission Contents

- `app/`: Next.js application source, API routes, tests, Convex schema, and setup docs.
- `app/.env.example`: Environment variable template for optional live integrations.
- `.gitignore`: Shared ignore rules for dependencies, build output, local env files, and generated state.

The copied submission folder intentionally does not include the previous workspace archive, hackathon reference material, the older nested `67labs` handoff folder, local `.env` files, Git metadata, or local agent/tooling state.

## Quick Start

```bash
cd app
npm install
npm run dev
```

Open http://localhost:3000.

The demo works without API keys. Without credentials, the app uses deterministic fallback data for the AI plan, research trace, Eventbrite workflow, communications, readiness scoring, and Cherry Q&A.

## Optional Live Integrations

```bash
cd app
cp .env.example .env.local
```

Add only the keys needed for the integrations you want to demonstrate:

- `OPENAI_API_KEY`: Live agent planning and communications through the OpenAI Responses API.
- `OPENAI_MODEL` / `OPENAI_SMALL_MODEL`: Model overrides. Defaults are already provided in `.env.example`.
- `EXA_API_KEY`: Live venue, sponsor, and event-operations research.
- `EVENTBRITE_PRIVATE_TOKEN` or `EVENTBRITE_API_KEY`: Eventbrite account and attendee checks.
- `NEXT_PUBLIC_CONVEX_URL` and `CONVEX_DEPLOY_KEY`: Optional Convex backend setup.

## Verification Commands

```bash
cd app
npm run build
npm run test:e2e
```

`npm run test:e2e` uses Playwright. The Playwright config starts the Next.js dev server automatically and runs the main organizer demo flows.

## Technology Summary

- Next.js 15 App Router
- React 19
- TypeScript
- Tailwind CSS
- Lucide React icons
- Next.js Route Handlers for app APIs
- OpenAI Responses API integration with deterministic fallback mode
- Exa search integration with seeded fallback mode
- Eventbrite API credential and attendee checks with manual review fallback
- Convex schema scaffold for backend persistence
- Playwright end-to-end tests

See [`app/README.md`](app/README.md) for detailed run, test, environment, and demo instructions.
