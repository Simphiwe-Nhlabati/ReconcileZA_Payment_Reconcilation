# AGENTS.md — ReconcileZA

This repository contains **ReconcileZA**, a South African SME-focused fintech application for **near real-time payment reconciliation**: ingest bank statement transactions, auto-match them to invoices, and stream updates to the UI using **WebSockets**.

This file tells coding agents (and contributors) how to work in this codebase, what conventions to follow, and how to run the project using **uv** (Python) and **bun** (TypeScript).

---

## 1) High-level overview

### What ReconcileZA does
- Import bank transactions (CSV/OFX) for one or more bank accounts.
- Normalize transactions into a canonical schema.
- Run a deterministic **matching engine** to link transactions to invoices.
- Show a **Review Queue** for exceptions (unmatched, ambiguous, partial, over/under payments).
- Broadcast real-time events to connected clients via **WebSockets**.
- Maintain an **audit log** (who did what, when, and why) suitable for fintech workflows.

### Key product screens
- Login / Workspace selection
- Setup wizard (bank account + statement mapping)
- Dashboard (KPIs + real-time activity feed)
- Imports (statement upload + results)
- Review Queue (manual match/unmatch)
- Invoices / Customers
- Reports / Exports
- Audit log (admin/finance)

---

## 2) Tech stack

### Backend
- **Python + Nexios** (ASGI)
- **SQLAlchemy 2.x (async)** + **Alembic** migrations
- **PostgreSQL** via **asyncpg**
- **WebSockets** for real-time events
- Auth: JWT (recommended) + RBAC

### Frontend
- **Solid.js** (Vite SPA)
- Router: `@solidjs/router`
- Data fetching/cache: `@tanstack/solid-query`
- Validation: `zod`
- WebSockets via native browser `WebSocket`

### Tooling requirements
- **uv** for Python dependency and environment management
- **bun** for Node/TS dependencies and scripts
- PostgreSQL (local install or Docker)

---

## 3) Repo layout (expected)

