# AI-Powered Construction Material Marketplace

Version 1 foundation for a construction material marketplace connecting buyers, suppliers, and administrators.

## Approved documents

- [`plan.md`](plan.md) — approved requirements and business rules.
- [`implementation-plan.md`](implementation-plan.md) — approved phase-by-phase implementation plan.

## Approved stack

- Frontend: React + TypeScript, Tailwind CSS, shadcn/ui
- Backend: Node.js + Express + TypeScript
- Database: PostgreSQL + Drizzle ORM
- Auth: JWT
- Maps: Google Maps JavaScript API using the Google Maps Demo Key (prototype-only; 100 requests/day per supported API)
- Distance: Haversine formula
- Road travel time: OpenRouteService

## Current status

- **Phase 1:** repository foundation, API health endpoint, frontend shell, error/configuration conventions, and baseline tests.
- **Phase 2:** PostgreSQL/Drizzle schema, initial migration, database client, seed framework, and schema tests.
- **Phase 3:** shared backend foundation — response/error conventions, request validation, authorization helpers, rate limiting, audit/email/storage/settings/scheduler services, plus frontend auth shell and error boundary.
- **Phase 4:** JWT authentication — buyer/supplier registration, simulated email verification, login, refresh rotation, logout, password reset, lockout, auth pages, and protected account route.
- **Phase 5:** role profiles, private business-license upload, supplier approval/rejection/resubmission, account suspension/reactivation/deactivation, fulfillment-access grants, audit logs, and admin review pages.
- **Phase 6:** master material catalog, categories, admin catalog images, supplier material proposals, supplier offer management, archive/restore behavior, public catalog browsing, and active offer comparison.
- **Phase 7:** buyer address book with Google Maps pin picker and browser geolocation, one-default-address rule, supplier base location and delivery-radius settings, Haversine distance utility, and address snapshot helper.
- **Phase 8:** explainable five-factor recommendation engine with eligibility filtering, min-max scoring, stock-coverage scale, rating fallback, supplier rating exclusion rules, recommendation UI, and a disabled public endpoint until Phase 9 routing is integrated.

No authentication, catalog, order, payment, recommendation, or other business features are implemented yet.

## Requirements

- Node.js 20.19+ (project developed on Node 24)
- npm 11+

## Setup

```bash
cp .env.example .env
npm install
```

`npm install` uses npm workspaces and installs both `client/` and `server/`.

## Development

Run the backend:

```bash
npm run dev:server
```

Run the frontend in a second terminal:

```bash
npm run dev:client
```

Or run both:

```bash
npm run dev
```

Default URLs:

- Frontend: `http://localhost:5173`
- API: `http://localhost:4000/api/v1`
- Health: `http://localhost:4000/api/v1/health`

Vite proxies `/api` requests to the API server during development.

## Database

Phase 2 defines the complete Version 1 schema and one baseline migration in `server/src/db/migrations/`.

The project uses **Neon Postgres only** as the managed PostgreSQL service. Neon Auth, AI Gateway, object storage, functions, and realtime are intentionally not part of Version 1.

The server and Drizzle commands load environment files in this order:

1. `.env.local`
2. `.env`

at the project root, and the same files under `server/` when running workspace commands. `DATABASE_URL` is the pooled runtime connection; `DATABASE_URL_UNPOOLED` is preferred for migrations and seeding.

```bash
npm run db:generate --workspace server
npm run db:migrate --workspace server
npm run db:seed --workspace server
```

The default system settings seeded in Phase 2 are:

- delivery buffer: 30 minutes
- fallback speed: 25 km/h
- same-day cutoff: 18:00
- notification retention: 90 days

## Google Maps Demo Key

The map picker uses the Google Maps Demo Key, not a billed production key. Supported demo features used here are map rendering, advanced markers, and click events with `DEMO_MAP_ID`.

Set in the root `.env.local`:

```bash
VITE_GOOGLE_MAPS_DEMO_KEY=your_demo_key_here
```

`VITE_GOOGLE_MAPS_API_KEY` remains accepted as a legacy alias. The Demo Key is for prototyping only and currently allows 100 requests per day per supported API. Moving to production requires a billed Google Maps Platform key.

## Checks

```bash
npm run typecheck
npm run build
npm test
npm run lint
```

## Notes

- The API uses `/api/v1` as its prefix.
- API responses use either `{ "data": ... }` or `{ "error": { "code", "message", "requestId" } }`.
- Simulated email, payment, recommendation, and order features are intentionally not part of Phase 1 or Phase 2.
