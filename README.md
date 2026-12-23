# HIMS (Hospital Information Management System)

Next.js modular monolith MVP focused on the **Doctor module**, with PostgreSQL, Keycloak (OIDC via Auth.js), and Kafka outbox events.

## Quick start (Docker)

```bash
cp .env.example .env
docker compose up --build
```

- App: http://localhost:3000
- Keycloak admin: http://localhost:8080/admin (admin / admin) — use **HTTP**, not HTTPS (local dev disables `ssl_required` via `keycloak-bootstrap`)
- Demo doctor: `doctor` / `doctor` at login → Keycloak

## Local development

```bash
cp .env.example .env
docker compose up postgres kafka keycloak -d
npm install --legacy-peer-deps
npx prisma migrate deploy
npm run db:seed
npm run dev
# optional: npm run worker
```

## Tests

```bash
npm test
npx playwright test
```

## Roles & Keycloak administration

HIMS authorization is driven by **realm roles** in the `hims` realm:
`DOCTOR`, `NURSE`, `ADMIN`, `PHARMACIST`, `LAB_TECH`. The app requests the
`roles` scope and merges role claims from the profile/userinfo, access
token, and ID token (`realm_access.roles`, `resource_access.*.roles`, flat
`roles`). No role claim = an authenticated session with no module access:
middleware blocks every module and lands on `/unauthorized` (demo email
fallback is off by default; see `.env.example`). Keeping the session —
instead of denying sign-in — preserves the ID token needed for pure
logout (below), so there is no SSO loop.

**Assigning a role to a user (Keycloak admin UI)**

1. Select realm **hims** (top-left) → **Users** → pick the user → **Role mappings**.
2. **Assign roles** → search by role name (e.g. `DOCTOR`) and assign it.
   Realm roles appear without a client chip. The `account` (`view-profile`,
   `manage-account`, …), `broker`, and `realm-management` entries are
   built-in *client* roles — assigning them grants nothing in HIMS. This is
   the most common setup mistake: the dialog's first page is full of client
   roles, so always search for the role name.
3. The user must **sign out and sign in again** — roles are frozen into the
   session token at login, so a newly assigned role has no effect on an
   existing session. Sign-out is a *pure* logout: it ends both the Auth.js
   session and the Keycloak SSO session (OIDC end-session with the stored
   ID token as `id_token_hint`), so the next sign-in always shows the
   Keycloak form and can use a different user.

Seed users (`doctor`/`nurse`/`admin`) already carry the matching realm role
from `infra/keycloak/realm.json`.

**Converging a running Keycloak**

`realm.json` is imported only on an empty Keycloak database, so editing it
does nothing to an existing deployment. The `keycloak-bootstrap` compose
service runs `infra/keycloak/bootstrap.mjs` on every `docker compose up`
and idempotently ensures: `sslRequired=NONE`, the realm roles above,
`roles` as a default scope of `hims-app`, the built-in `roles` scope
mappers emitting roles into access token **and** ID token **and** userinfo
(Keycloak ships with id/userinfo disabled), and the seed users with their
role mappings. It can also be run directly against a local Keycloak:

```bash
node infra/keycloak/bootstrap.mjs   # KC_URL=http://localhost:8080 by default
```

Set `AUTH_DEBUG_ROLES=true` on the app to log which token each resolved
role came from (sign-in troubleshooting).

## Architecture

- `src/modules/*` — bounded contexts (clinical, core, events, security)
- Server Actions + Route Handlers for mutations/reads
- `src/worker/outbox-relay.ts` — publishes `outbox_events` to Kafka topics (`hims.*.v1`)