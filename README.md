# ELEVATE Admin Dashboard & Business Management System

ELEVATE is a single-owner private administrator portal and end-to-end business management system built for managing client inquiries, project delivery, invoicing, payments, sales pipeline opportunities, quotations, forecasting, retention, and marketing attribution.

---

## Dashboard Modules

### Workspace
- **Overview:** Executive KPI summary, revenue and pipeline highlights, recent inquiries, and priority follow-up alerts.
- **Inquiries:** Triage incoming client inquiries, update statuses, and convert qualified leads into client profiles.
- **Follow-Up Center:** Scheduled follow-up calendar and action queue for pending leads and active engagements.
- **Clients:** Centralized client directory with full relationship profiles, contact history, and linked projects/invoices.
- **Projects:** Delivery tracking across `Pending`, `In Progress`, `Under Review`, and `Completed` stages with timelines.
- **Invoices & Payments:** Itemized invoice authoring, status controls, and transactional payment recording.
- **Tasks:** Operational task management linked to clients and projects with priority and status tracking.
- **Activity History:** Chronological log of client meetings, phone calls, email follow-ups, and general updates.

### Sales & Growth
- **Services & Packages:** Service catalog and tiered package pricing management.
- **Sales Pipeline:** Multi-stage opportunity tracking with stage-transition timestamps and win/loss attribution.
- **Quotations:** Discounted quote generation with immutable conversion to invoices upon acceptance.
- **Forecasting:** Weighted pipeline revenue projections and conversion analytics.
- **Client Retention:** Inactive client detection and re-engagement monitoring.
- **Marketing:** Campaign budget tracking, channel attribution, and inquiry ROI insights.

### Operations & Resilience
- **Workspace Backup Export:** Administrator-gated JSON snapshot export covering all 11 Firestore collections (see [`docs/BACKUP_AND_RECOVERY.md`](docs/BACKUP_AND_RECOVERY.md)).

---

## Technology Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4
- **UI & Visualization:** Lucide React, Motion
- **Backend & Data:** Firebase Authentication, Cloud Firestore (11 collections secured by strict schema-validating security rules)
- **Testing & Tooling:** Vitest (`unit`, `components`, and `rules` projects), Testing Library, `@firebase/rules-unit-testing`, Firebase CLI (`15.37.0`), Bun (`bun.lock`)

---

## Local Development Setup

### Prerequisites
- **Node.js 22+** and **Bun** (lockfile managed via `bun.lock`)
- **Java JDK 21+** (required only when running local Firestore Emulator rules tests)

### Installation & Running Locally

1. **Install dependencies using the frozen lockfile:**
   ```bash
   bun install --frozen-lockfile
   ```
   *(Do not generate `package-lock.json`; `bun.lock` is the canonical lockfile.)*

2. **Configure local environment variables (optional for staging isolation):**
   Copy `.env.example` to `.env.local` if you need custom environment overrides:
   ```bash
   cp .env.example .env.local
   ```
   Never commit `.env`, `.env.local`, service-account JSONs, or private key files.

3. **Start the development server (port 3000):**
   ```bash
   bun run dev
   ```
   *(or `npm run dev`)*

4. **Create a production bundle:**
   ```bash
   bun run build
   ```

---

## Testing & Verification Commands

| Purpose | Command |
|---|---|
| TypeScript type check | `bun run lint` (or `npm run lint`) |
| Unit & component test suite | `bun run test` (or `npm run test`) |
| Watch mode (unit & components) | `bun run test:watch` |
| Test coverage report | `bun run test:coverage` |
| Firestore rules TypeScript check | `npx tsc -p tsconfig.test.json --noEmit` |
| Firestore rules emulator tests | `npm run test:rules` |
| Isolated emulator test invocation (CI equivalent) | `GCLOUD_PROJECT=demo-elevate-rules firebase emulators:exec --only firestore --project demo-elevate-rules "./node_modules/.bin/vitest run --project rules"` |

---

## Firebase Environments & Security Boundaries

### Production Environment (`elevate-business-system`)
- By default, `src/lib/firebase.ts` connects to the production Firebase project **`elevate-business-system`** with single-owner administrator access enforced by both Firebase Authentication and `firestore.rules`.
- Staging isolation is available via `VITE_APP_ENV="staging"` (configured in `.env.staging.local`), which explicitly blocks reusing the production project ID or production administrator UID.

### Isolated Firestore Rules Testing (`demo-elevate-rules`)
- All automated security rules tests under `tests/rules/` execute exclusively against the local Firestore Emulator (`127.0.0.1:8088`, `singleProjectMode: true` in `firebase.json`) using the offline project ID **`demo-elevate-rules`** (`GCLOUD_PROJECT=demo-elevate-rules`).
- Rules tests run completely offline and require zero production Firebase credentials.

### Deployment Safety Warning
> **WARNING — No Automatic Rules Deployment:**  
> Production Firestore security rules (`elevate-business-system`) must **never** be deployed automatically by `.github/workflows/firestore-rules.yml` or any CI test job. The GitHub Actions workflow operates with read-only repository permissions (`contents: read`) solely to verify `firestore.rules` against the isolated `demo-elevate-rules` emulator. Production rule deployments must remain an explicit, reviewed, manual operator action.
