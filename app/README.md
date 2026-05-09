# 67labs App

67labs is an AI event-ops command center for planning, running, judging, and wrapping up hackathons. It is designed as a hackathon organizer cockpit: the app collects an event brief, generates an operating plan, prepares approval-gated logistics and communications, supports attendee import, recommends sponsor tracks, scores demo readiness, generates judge packets, and answers event questions through Cherry.

Live demo: https://67labs.shipit.systems

## Requirements

- Node.js 20 or newer
- npm

## Run Locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

The application is mock-first. It runs without API keys using deterministic demo data and generated outputs, which makes it suitable for judging and local review immediately after install.

## Environment Setup

Create a local environment file only if you want live integrations:

```bash
cp .env.example .env.local
```

Core variables:

- `OPENAI_API_KEY`: Enables live planning and communications through the OpenAI Responses API.
- `OPENAI_MODEL`: Primary model used by the server-side agent workflow. Defaults to `gpt-5.5`.
- `OPENAI_SMALL_MODEL`: Secondary model fallback. Defaults to `gpt-5.4-mini`.
- `NEXT_PUBLIC_CONVEX_URL`: Convex deployment URL, if using Convex live.
- `CONVEX_DEPLOY_KEY`: Convex deploy key for deployment or CI.
- `EXA_API_KEY`: Enables live event, venue, sponsor, and logistics research.

Optional integration variables:

- `EVENTBRITE_PRIVATE_TOKEN` or `EVENTBRITE_API_KEY`: Enables Eventbrite credential validation and attendee preview checks.
- `SMTP_*`, `RESEND_API_KEY`, `SENDGRID_API_KEY`: Placeholders for email provider integration.
- `ELEVENLABS_API_KEY`, `FAL_API_KEY`, `GOOGLE_API_KEY`: Placeholders for voice and media workflows.
- `SMITHERY_API_KEY`, `DAYTONA_API_KEY`, `CURSOR_SDK_KEY`: Placeholders for workflow and repo verification integrations.

Do not commit `.env`, `.env.local`, or any file containing real credentials.

## Common Commands

```bash
npm run dev
```

Starts the local Next.js development server.

```bash
npm run build
```

Creates a production build.

```bash
npm run start
```

Starts the production server after a successful build.

```bash
npm run test:e2e
```

Runs the Playwright end-to-end suite. Playwright starts the Next.js dev server automatically and verifies the core demo paths.

## Demo Flow

1. Open the app and review the seeded Singapore AI Engineer hackathon brief.
2. Generate an event operating plan.
3. Review approval-gated venue, catering, Eventbrite, email, and announcement drafts.
4. Import Eventbrite-style attendees from CSV.
5. Form teams and recommend sponsor tracks.
6. Score project readiness and surface scope warnings.
7. Generate judge packets and event communications.
8. Ask Cherry event questions and review the answer trail.

## Live Mode Behavior

The server-side routes are written to degrade gracefully:

- If `OPENAI_API_KEY` is present, planning and communication generation call the OpenAI Responses API.
- If `OPENAI_API_KEY` is absent, deterministic fallback content is generated locally.
- If `EXA_API_KEY` is present, the research workflow calls Exa search.
- If `EXA_API_KEY` is absent, seeded research context is used.
- If Eventbrite credentials are present, the app can validate the account and preview attendees for an event ID.
- Eventbrite publishing or mutation is not automatic; external actions remain approval-gated.

## Application Structure

- `src/app/page.tsx`: Main app entry point.
- `src/components/PlannerWorkspace.tsx`: Primary organizer workspace UI and client-side workflow state.
- `src/app/api/agent/route.ts`: Event planning agent route.
- `src/app/api/communications/route.ts`: Communications draft generation route.
- `src/app/api/eventbrite/check/route.ts`: Eventbrite credential and attendee check route.
- `src/app/api/providers/route.ts`: Integration status route.
- `src/app/api/research/route.ts`: Research route.
- `src/lib/server/agentWorkflow.ts`: OpenAI, Exa, and Eventbrite planning workflow.
- `src/lib/server/communicationsWorkflow.ts`: OpenAI-backed communications workflow with fallback drafts.
- `src/lib/server/eventbriteWorkflow.ts`: Eventbrite API check workflow.
- `src/lib/engines.ts`: Local deterministic planning helpers, readiness scoring, recommendations, CSV parsing, judge packets, and Cherry answers.
- `src/lib/seed.ts`: Seeded event, attendee, sponsor, and organizer data.
- `convex/schema.ts`: Convex schema scaffold.
- `tests/e2e/`: Playwright end-to-end tests for the main flows.

## Technologies Used

- Next.js 15 with App Router
- React 19
- TypeScript
- Tailwind CSS
- Lucide React icons
- Next.js Route Handlers
- OpenAI Responses API
- Exa search API
- Eventbrite API
- Convex schema scaffold
- Playwright
- ESLint, PostCSS, and Autoprefixer

## Convex Setup

The source includes a Convex schema. To connect a live Convex project:

```bash
npx convex dev
```

Copy the generated Convex URL into `.env.local` as `NEXT_PUBLIC_CONVEX_URL`.

The UI keeps a seeded local fallback, so Convex is optional for the hackathon demo.
