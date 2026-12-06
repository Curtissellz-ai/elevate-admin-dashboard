# Firestore Security Rules Test Directory

This directory contains Stage 8 Firestore security rules tests powered by `@firebase/rules-unit-testing` and `vitest` (`--project rules` in `node` environment).

## Running Emulator Rules Tests

Running `npm run test:rules` executes:

```bash
firebase emulators:exec --only firestore "vitest run --project rules"
```

### Prerequisites

- **Java JDK 21+** (required by Firebase CLI `15.36.0`; OpenJDK 21 is provisioned in this container at `/usr/bin/java`).
- Emulator configuration in `/firebase.json` binds the local Firestore Emulator to `127.0.0.1:8088` (avoiding port `8080`, which is used by the container proxy).
- Tests evaluate `/firestore.rules` locally without connecting to any cloud Firebase project or production data.
