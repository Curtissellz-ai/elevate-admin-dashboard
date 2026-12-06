# ELEVATE Business Management System — Backup, Recovery & Staging Operations Runbook

## 1. Scope & Covered Collections

ELEVATE persists all business state in Cloud Firestore across 11 collections:

1. `inquiries` (public submission + admin triage)
2. `clients`
3. `projects`
4. `invoices`
5. `payments`
6. `tasks`
7. `clientActivities`
8. `services`
9. `opportunities`
10. `quotations`
11. `campaigns`

Client-local preferences (`elevate_automation_config_v1`, `elevate_stage_weights_v1`, `elevate_retention_threshold_days_v1`, `elevate_dismissed_auto_notifications_v1`) are stored in `localStorage` and regenerate safely with default values if cleared.

---

## 2. Two-Tier Backup Architecture

### Tier A — Zero-Cost Local Administrator Snapshot (Implemented in App)
- **Utility:** `src/utils/workspaceBackup.ts` (`exportWorkspaceBackupJson`, `serializeWorkspaceBackup`, `validateWorkspaceBackupPayload`)
- **UI Trigger:** Automation & Scoring Rules modal -> **Backup JSON** button (calls `handleExportWorkspaceBackup` in `src/App.tsx`).
- **Security:** Enforces single-owner `AUTHORIZED_ADMIN_UID` gate before serializing; excludes API keys, tokens, and credentials.
- **Format:** `elevate-workspace-backup-YYYY-MM-DD.json` (`schemaVersion: "elevate-workspace-backup-v1"`) with per-collection counts and ISO timestamps for all 11 collections.
- **Recommended Cadence:** Before any major schema/rule update, staging sync, or monthly accounting close.

### Tier B — Automated Cloud Firestore Backups (Requires Paid GCP Blaze Plan & Approval)
> **Status:** Designed below for explicit owner authorization. **Not enabled automatically** because managed Firestore exports, Cloud Storage retention, PITR, and Cloud Scheduler require an active **Firebase Blaze (Pay-as-you-go)** billing account.

#### Paid Infrastructure Components Requiring Explicit Owner Approval
1. **Firebase Blaze Plan** on production project `elevate-business-system` (required for Cloud Storage exports, Cloud Scheduler, and Firestore Backups/PITR).
2. **Dedicated Cloud Storage (GCS) Backup Bucket**:
   - Bucket name: `gs://elevate-business-system-backups` (regional multi-AZ or dual-region matching the Firestore database location, with Uniform Bucket-Level Access, public access prevention `enforced`, and versioning enabled).
3. **Firestore Point-in-Time Recovery (PITR)**:
   - Enable 7-day PITR window on `(default)` database (`gcloud firestore databases update --database="(default)" --enable-pitr`).
4. **Scheduled Managed Exports (`gcloud firestore backups schedules` or Cloud Scheduler + Firestore Export API)**:
   - **Daily Schedule:** `02:00 UTC` daily managed export to `gs://elevate-business-system-backups/daily/YYYY-MM-DD/` (retention: 14 weeks / 30 days via GCS Object Lifecycle Management).
   - **Weekly/Monthly Archive:** Retention `90 days` (Nearline/Coldline lifecycle transition after 30 days).

#### Example Provisioning Commands (Execute ONLY After Owner Approves Billing & Cloud Changes)
```bash
# 1. Create dedicated GCS backup bucket (match Firestore region, e.g., nam5 or europe-west1)
gcloud storage buckets create gs://elevate-business-system-backups \
  --project=elevate-business-system \
  --location=nam5 \
  --uniform-bucket-level-access \
  --public-access-prevention

# 2. Enable 7-day Point-in-Time Recovery (PITR)
gcloud firestore databases update \
  --project=elevate-business-system \
  --database="(default)" \
  --enable-pitr

# 3. Create daily Firestore managed backup schedule (7-day or 14-week retention)
gcloud firestore backups schedules create \
  --project=elevate-business-system \
  --database="(default)" \
  --recurrence=daily \
  --retention=14w

# 4. Manual on-demand export to GCS
gcloud firestore export gs://elevate-business-system-backups/manual/$(date -u +%Y%m%dT%H%M%SZ) \
  --project=elevate-business-system
```

---

## 3. Restore & Verification Procedures

### Always Restore Into Staging First (`elevate-business-staging`)
Never test a restore directly against production (`elevate-business-system`):

1. **Validate Snapshot Integrity:**
   - For Tier A JSON exports, run `validateWorkspaceBackupPayload(rawJson)` to verify `schemaVersion`, all 11 collection keys, and exact record counts.
   - For Tier B GCS exports, inspect the export metadata prefix in `gs://elevate-business-system-backups/...`.
2. **Import Into Isolated Staging Project:**
   ```bash
   gcloud firestore import gs://elevate-business-system-backups/daily/YYYY-MM-DD/ \
     --project=elevate-business-staging
   ```
3. **Verify Relational & Financial Consistency in Staging:**
   - Launch staging dashboard with `.env.staging.local` (`VITE_APP_ENV="staging"`).
   - Verify `clients`, `projects`, `invoices`, `payments`, and `quotations` counts match expected ledger totals.
   - Verify `quotations.convertedInvoiceId` links resolve to `inv_qt_<quotationId>` documents without duplicates.
4. **Controlled Production Recovery (Maintenance Window):**
   - Temporarily communicate maintenance window.
   - Run targeted collection import (`--collection-ids=...`) or full PITR restore to a safe recovery database/timestamp, then verify live reads with the authorized admin account.

---

## 4. Single-Owner Administrator Access Recovery Procedure

ELEVATE enforces strict single-owner access via:
- `firestore.rules`: `request.auth != null && request.auth.uid == 'QdOepojzpPV8cTB8jSqgU003lGL2'`
- Application runtime (`src/lib/firebase.ts`): `AUTHORIZED_ADMIN_UID`

### Scenario A — Owner Forgot Password (Same Firebase Auth UID Preserved)
1. Use Firebase Console -> Authentication -> Users -> locate `QdOepojzpPV8cTB8jSqgU003lGL2` -> **Reset password** (or send password reset email).
2. Confirm MFA/email recovery channels on the owner's email account remain active.
3. No code or `firestore.rules` changes are required because the UID remains identical.

### Scenario B — Owner Account Lost / Compromised (Emergency UID Rotation)
1. **Disable compromised UID immediately** in Firebase Console -> Authentication -> Users (`QdOepojzpPV8cTB8jSqgU003lGL2` -> Disable account).
2. Create the new administrator user in Firebase Authentication and copy the new UID.
3. **Verify in staging first**, then update:
   - `firestore.rules` (`isAuthorizedAdmin()` UID check)
   - `src/lib/firebase.ts` (`PRODUCTION_ADMIN_UID` / `VITE_AUTHORIZED_ADMIN_UID`)
   - `tests/rules/firestore.rules.test.ts` and `npm run test:rules`
4. Deploy updated rules (`firebase deploy --only firestore:rules`) and rebuild/redeploy the web app immediately so the old UID is rejected at both security rules and UI layers.
