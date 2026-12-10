# Tron — Virtual Learning Environment

A virtual learning environment that offers interactive cyber labs, narrative Godot chapters, an authenticated browser terminal, and timed reconnaissance/security quests.

## Prerequisites
- [Node.js 22+](https://nodejs.org/en/)
- [pnpm](https://pnpm.io/) (`pnpm@11.5.0`)
- [Neon](https://neon.com/) PostgreSQL project (or local PostgreSQL)

## Environment Variables
Copy `.env.example` to `.env` (or run `neon deploy` to provision and pull Neon credentials automatically):
- `PORT` (defaults to `3000`)
- `SESSION_SECRET` (long random string for Express sessions)
- `DATABASE_URL` (PostgreSQL connection string)
- `NEON_AUTH_BASE_URL` / `NEON_AUTH_JWKS_URL` (optional Neon Auth JWT verification)

## Stack & Dependencies
- **Backend:** Express 5, TypeScript, Zod, `express-session` + `connect-pg-simple`, `bcrypt`, `jose`
- **Database:** Neon PostgreSQL (`pg`)
- **Terminal:** `node-pty` + `socket.io` (session-authenticated on the main HTTP server) + `xterm.js`
- **Frontend & Labs:** EJS templates, OKLCH CSS design tokens (`tokens.css` / `app.css`), and Godot WASM chapters (`public/Chapter*`)

## How to Start
1. Clone the repository.
2. Install dependencies:
   ```bash
   pnpm install
   ```
3. Configure `.env` (or run `neon deploy` to pull `DATABASE_URL` and Neon Auth variables).
4. Run checks, build, and start the server:
   ```bash
   pnpm run lint
   pnpm run typecheck
   pnpm run build
   pnpm test
   pnpm start
   ```
   Or start in watch mode during development:
   ```bash
   pnpm run dev
   ```
   The web application and authenticated PTY terminal both run on `http://localhost:3000`.

## Use Cases
- Hands-on academic cybersecurity learning (OSINT, scanning, password auditing)
- Server-persisted quest scoring and progress tracking
- In-context Field Manual (`/manual`), slide-over mission hints (`/hints`), and quest-aware TronBot drawer

## Future Improvements & When to Consider a New Stack

### Completed Modernization Baseline
- Migrated backend to **Express 5 + TypeScript** with Zod request validation and central async error handling.
- Consolidated **PostgreSQL (Neon)** user accounts, sessions (`connect-pg-simple`), and server-side quest progress (`quest_progress`).
- Unified the **`node-pty` + `socket.io`** terminal onto the main server behind session authentication.
- Replaced duplicated quest/hint/manual HTML pages with `/quest/:id`, `/hints`, `/manual`, and slide-over `<dialog>` drawers.

### Potential Next Improvements (Current Stack)
- **Containerized Lab Isolation:** Route each student's PTY session into an ephemeral Docker/Kali container with resource limits instead of spawning a host shell.
- **Live AI Assistant:** Connect the TronBot drawer to an authenticated `/api/assistant` endpoint (e.g., via Neon AI Gateway) for contextual explanations without leaking quest answers.
- **Neon Auth Browser Flow:** Wire full client sign-in/OAuth flows via `NEON_AUTH_BASE_URL` if moving beyond university-ID registration.

### When Would a New Stack Make Sense?
Only consider migrating (e.g., **Fastify/Express + TypeScript + React/Next.js + Docker**) if you plan to turn this from a capstone project into a **multi-tenant SaaS cyber range** with per-student isolated Docker VMs, real-time leaderboards, and an admin CMS for authoring new labs. For a focused, fast, maintainable learning platform, continuing to iterate on the current **Express 5 + TypeScript + EJS + Neon Postgres + xterm** codebase is much cleaner and avoids unnecessary rebuilds.
