# HR Management System

A full-stack HR platform for managing employees, leave, and attendance, with role-based access control, approval workflows, and a complete audit trail.

![TypeScript](https://img.shields.io/badge/TypeScript-5.5-3178C6?logo=typescript&logoColor=white)
![NestJS](https://img.shields.io/badge/NestJS-10-E0234E?logo=nestjs&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-14-000000?logo=nextdotjs&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-5-2D3748?logo=prisma&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-ready-2496ED?logo=docker&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-green)

The project started from a written requirements spec (21 requirements with testable acceptance criteria) and implements the MVP scope: authentication, RBAC with data scopes, employee records, leave and attendance workflows, file handling, dashboards, reports, notifications, and audit logging.

---

## Table of Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Getting Started](#getting-started)
- [Usage](#usage)
- [Project Structure](#project-structure)
- [Challenges & Solutions](#challenges--solutions)
- [Known Issues](#known-issues)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License](#license)

---

## Features

| Area | What it does |
|---|---|
| **Authentication** | JWT access tokens (15 min) and refresh tokens (7 days) with rotation. Reusing a refresh token revokes its whole token family. Login lockout after 5 failed attempts. |
| **RBAC** | Six roles (`EMPLOYEE`, `MANAGER`, `HR`, `AUDITOR`, `SYSTEM_ADMIN`, `EXECUTIVE`) mapped to permission codes such as `leave:approve`. Each role assignment carries a data scope: `SELF`, `TEAM`, `DEPARTMENT`, or `ORGANIZATION`. |
| **Employee Management** | Employee records with search, filters, and pagination. Status lifecycle (`PENDING → ACTIVE → SUSPENDED → TERMINATED`), field-level change history, and optimistic locking to prevent lost updates. |
| **Leave Management** | Configurable leave types, per-year balances with a transaction ledger, and a request workflow (`DRAFT → PENDING_APPROVAL → APPROVED / REJECTED / CANCELLED`) routed to the direct manager. |
| **Attendance** | Clock events from web, file import, device, or API sources. Duplicate events are ignored. Daily records calculate late, early-leave, and work minutes. Adjustment requests go through approval, and closed periods are locked. |
| **File Upload** | SHA-256 checksum, type and size limits, and a scan status that blocks downloads until a file is marked safe. |
| **Dashboard & Reports** | Role-aware dashboard plus employee, leave, and attendance reports. All results are filtered by the caller's data scope. |
| **Audit Log** | Records actor, action, resource, result, before/after values, and a correlation ID for every sensitive action, including logins and token revocations. |
| **Notifications** | In-app notifications for approval requests and decisions. |
| **API Docs** | Swagger UI generated from the NestJS controllers. |
| **Payroll** | Database schema and permissions exist, but the module is **disabled by default** (`payroll.enabled = false`) until business rules are confirmed. |

---

## Screenshots

<!--
  Add screenshots to docs/screenshots/ and uncomment the lines below.
  Use seeded demo data only. Never commit real employee data.

![Login](docs/screenshots/login.png)
![Dashboard](docs/screenshots/dashboard.png)
![Leave Request](docs/screenshots/leave-request.png)
![Swagger API Docs](docs/screenshots/swagger.png)
-->

_Screenshots coming soon._

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Zustand, Axios |
| Backend | NestJS 10, TypeScript, Passport JWT, class-validator |
| Database | PostgreSQL 16, Prisma ORM 5 |
| Security | Helmet, `@nestjs/throttler` rate limiting, bcrypt (cost 12) |
| API Docs | Swagger / OpenAPI (`@nestjs/swagger`) |
| DevOps | Docker (multi-stage, non-root user), Docker Compose, health checks |

---

## Architecture

```
┌──────────────────┐      HTTPS / JSON       ┌───────────────────────────┐
│  Next.js (3001)  │ ──────────────────────▶ │  NestJS REST API (3000)   │
│  Zustand + Axios │ ◀────────────────────── │                           │
└──────────────────┘    JWT Bearer token     │  Guards:  JWT → Permission │
                                             │           → Data Scope     │
                                             │  Interceptor: Correlation  │
                                             │  Filter:  Global errors    │
                                             └─────────────┬─────────────┘
                                                           │ Prisma
                                             ┌─────────────▼─────────────┐
                                             │      PostgreSQL 16        │
                                             │  27 tables incl. audit_logs│
                                             └───────────────────────────┘
```

Every protected request passes through three checks in order: a valid JWT, the required permission code, and the caller's data scope. A manager with `TEAM` scope can only see employees in their department, even when calling the API directly.

---

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 20 or later
- [Docker](https://www.docker.com/) with Docker Compose
- npm

### 1. Clone the repository

```bash
git clone https://github.com/<your-username>/HR-Management-System.git
cd HR-Management-System
```

### 2. Start the database

```bash
cd backend
cp .env.example .env
docker compose up -d postgres
```

PostgreSQL runs on **port 5433** on the host, so it won't clash with a local Postgres on 5432.

### 3. Set up and run the backend

```bash
npm install
npx prisma db push      # create tables from prisma/schema.prisma
npm run prisma:seed     # roles, permissions, departments, demo users
npm run start:dev
```

The API runs at `http://localhost:3000` and Swagger is available at `http://localhost:3000/docs`.

> Use `prisma db push` rather than `prisma migrate deploy`. Migration files are not committed yet (see [Known Issues](#known-issues)).

### 4. Run the frontend

In a new terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3001`.

### Configuration

The backend reads `backend/.env`. Start from `.env.example`:

| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5433/com7_hr` | PostgreSQL connection string |
| `JWT_ACCESS_SECRET` | — | Secret for access tokens. **Change in any shared environment.** |
| `JWT_REFRESH_SECRET` | — | Secret for refresh tokens. Must differ from the access secret. |
| `JWT_ACCESS_EXPIRATION` | `15m` | Access token lifetime |
| `JWT_REFRESH_EXPIRATION` | `7d` | Refresh token lifetime |
| `PORT` | `3000` | API port |
| `CORS_ORIGIN` | `*` | Allowed frontend origin, e.g. `http://localhost:3001` |
| `UPLOAD_DIR` | `./uploads` | Local storage path for uploaded files |
| `MAX_FILE_SIZE` | `10485760` | Max upload size in bytes (10 MB) |
| `THROTTLE_TTL` / `THROTTLE_LIMIT` | `60000` / `100` | Rate limit: requests per window (ms) |
| `MAX_LOGIN_ATTEMPTS` | `5` | Failed logins before lockout |
| `LOGIN_LOCKOUT_DURATION` | `900000` | Lockout duration in ms (15 min) |

The frontend reads `NEXT_PUBLIC_API_URL` from `frontend/.env.local`. It defaults to `http://localhost:3000`, so you only need the file if the API runs on another port.

### Run with Docker Compose

```bash
cd backend
docker compose up -d --build postgres api
```

The `api` image is a multi-stage build that runs as a non-root user and exposes a `/health` check. Only the backend is containerized at the moment.

---

## Usage

### Demo accounts

The seed script creates these accounts. All use the password `P@ssw0rd123`.

| Email | Role | Data scope |
|---|---|---|
| `hr.admin@com7.com` | HR | Organization |
| `manager@com7.com` | Manager | Team (IT department) |
| `employee@com7.com` | Employee | Self |
| `admin@com7.com` | System Admin | Organization (technical permissions only) |

> These credentials exist for local development only. Do not run the seed script against a production database.

### API example

```bash
# Log in
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"hr.admin@com7.com","password":"P@ssw0rd123"}'

# Use the returned accessToken
curl "http://localhost:3000/employees?page=1&limit=10" \
  -H "Authorization: Bearer <accessToken>"
```

### Main endpoints

| Module | Endpoints |
|---|---|
| Auth | `POST /auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/revoke-all` |
| Users | `GET /users/me` |
| Employees | `GET/POST /employees`, `GET/PATCH /employees/:id`, `PATCH /employees/:id/status`, `GET /employees/:id/history` |
| Leave | `GET/POST /leave/types`, `GET /leave/my-balance`, `POST /leave/balance/adjust`, `GET/POST /leave/requests`, `GET /leave/requests/pending`, `POST /leave/requests/:id/{submit,approve,reject,cancel}` |
| Attendance | `POST /attendance/events`, `/attendance/events/batch`, `GET /attendance/records`, `/attendance/records/my`, `POST /attendance/adjustments/:id/{approve,reject}`, `POST /attendance/periods/{close,reopen}` |
| Files | `POST /files/upload`, `GET /files/:id/download`, `GET /files/resource/:type/:id`, `DELETE /files/:id` |
| Notifications | `GET /notifications`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all` |
| Insights | `GET /dashboard`, `/reports/employees`, `/reports/leave`, `/reports/attendance` |
| Audit | `GET /audit` |
| Health | `GET /health`, `/health/ready` |

See Swagger at `/docs` for the full list with request and response schemas.

### API smoke test

`scripts/api-smoke-test.js` calls 31 endpoints with the HR demo account. Start the API first, then run:

```bash
node scripts/api-smoke-test.js
```

The script targets `http://localhost:3000`. Edit `BASE` at the top of the file if your API uses another port.

---

## Project Structure

```
HR-Management-System/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma        # 27 models: auth, RBAC, HR, leave, attendance, audit, payroll
│   │   ├── seed.ts              # roles, permissions, departments, demo users
│   │   └── init.sql             # generated SQL snapshot of the schema
│   ├── src/
│   │   ├── common/              # decorators, DTOs, enums, guards, interceptors, filters
│   │   ├── modules/
│   │   │   ├── auth/            # login, refresh rotation, logout, JWT strategies
│   │   │   ├── rbac/            # permission & data-scope guards
│   │   │   ├── users/
│   │   │   ├── employees/
│   │   │   ├── leave/
│   │   │   ├── attendance/
│   │   │   ├── files/
│   │   │   ├── dashboard/
│   │   │   ├── reports/
│   │   │   ├── notifications/
│   │   │   ├── audit/
│   │   │   └── health/
│   │   ├── prisma/              # PrismaService
│   │   └── main.ts              # bootstrap, Helmet, CORS, Swagger
│   ├── Dockerfile
│   ├── docker-compose.yml
│   └── .env.example
├── frontend/
│   └── src/
│       ├── app/                 # login, dashboard, employees, leave, attendance, files, reports, settings
│       ├── components/layout/
│       └── lib/                 # api.ts (Axios client), auth-store.ts (Zustand)
├── .kiro/specs/                 # requirements specification
└── scripts/
    └── api-smoke-test.js        # API smoke test
```

---

## Challenges & Solutions

**Stolen refresh tokens could keep a session alive indefinitely.**
Each login creates a token family. Every refresh issues a new refresh token and invalidates the old one. If an already-used token is presented again, the API treats it as theft and revokes every token in that family, then writes an audit event.

**Two HR staff editing the same employee could overwrite each other's changes.**
Employee, leave, and attendance records carry a `version` column. An update must send the version it read. If the version no longer matches, the API returns `409 Conflict` instead of silently overwriting.

**Attendance devices and integrations retry requests, which created duplicate clock-ins.**
A unique constraint on `(sourceType, sourceId)` and a lookup before insert make event ingestion idempotent. A replayed event returns the existing result and does not create a second record.

**Role checks alone could not stop a manager from reading another department's data.**
Permissions answer "can this user approve leave?", but not "whose leave?". Role assignments therefore store a data scope, and `RbacService` turns it into a Prisma `where` filter that every list, report, and dashboard query applies.

**Uploaded files could be downloaded before they were checked.**
New files start as `PENDING_SCAN`, and the download endpoint only serves files with status `SAFE`. The scan step is a stub today (see [Known Issues](#known-issues)), but the state machine is in place for a real scanner.

**Payroll rules were not confirmed, but the data model needed to stay stable.**
Payroll tables and permissions exist in the schema, while a `payroll.enabled` system config flag keeps the feature off. The module can be turned on later without a disruptive schema change.

---

## Known Issues

These issues came from running `scripts/api-smoke-test.js` against the current code (25 of 31 checks pass).

| Issue | Impact | Workaround |
|---|---|---|
| `GET /employees/:id/history`, `/leave/requests/pending`, and `/attendance/records/my` return `500` when `limit` is omitted (Prisma: `Argument take is missing`). | Callers that rely on default pagination fail. | Always pass `?page=1&limit=20`. |
| Access tokens stay valid after `POST /auth/revoke-all` until they expire. Only refresh tokens are revoked. | A revoked session can call the API for up to 15 minutes. | Keep `JWT_ACCESS_EXPIRATION` short. |
| `POST /auth/refresh` with a revoked token returns `500` instead of `401`. | Clients cannot tell an expired session apart from a server error. | Treat any refresh failure as "log in again". |
| Prisma migration files are git-ignored, so `docker compose up` runs `migrate deploy` with nothing to apply. | A fresh clone gets no tables through the `migrate` service. | Use `npx prisma db push`, as in [Getting Started](#getting-started). |
| The file security scan marks every file `SAFE` without scanning. | Uploaded files are not checked for malware. | Do not accept untrusted uploads until a scanner is integrated. |
| No unit or e2e test files yet. Jest is configured, but there are no `*.spec.ts` files. | Regressions are caught only by the smoke test. | Run `node scripts/api-smoke-test.js` before changes. |

---

## Roadmap

- [ ] Fix the issues listed in [Known Issues](#known-issues)
- [ ] Commit Prisma migrations and switch Docker Compose to `migrate deploy`
- [ ] Unit and e2e tests, plus a CI pipeline (GitHub Actions)
- [ ] **Payroll**: payroll runs, payslips, and separation of duties between calculation and approval
- [ ] **LINE and email notifications** with retry and per-user preferences
- [ ] **Excel / PDF export** for reports
- [ ] Object storage (MinIO or S3) and real malware scanning for uploads
- [ ] Redis and BullMQ for background jobs such as exports and notification delivery
- [ ] Frontend Docker image and a full-stack Compose setup
- [ ] SSO / MFA
- [ ] AI-assisted leave request summaries and employee search
- [ ] AWS deployment

---

## Contributing

1. Fork the repository and create a branch: `git checkout -b feature/short-description`
2. Follow the existing module layout in `backend/src/modules/` (controller, service, DTOs)
3. Run `npm run lint` and `node scripts/api-smoke-test.js` before opening a pull request
4. Describe what changed and why in the pull request. Link the requirement number from `.kiro/specs/` when relevant.

Open an issue first for large changes so the approach can be discussed.

---

## License

This project is licensed under the [MIT License](LICENSE).
