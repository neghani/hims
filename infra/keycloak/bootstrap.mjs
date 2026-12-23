/**
 * Idempotent Keycloak convergence for local development.
 *
 * `realm.json` is only imported on an empty Keycloak database
 * (`--import-realm`), so edits to it never reach an existing deployment.
 * This script runs on every `docker compose up` (keycloak-bootstrap
 * service) and converges the live realm to the desired state:
 *
 *   - sslRequired=NONE on master + hims (local HTTP)
 *   - HIMS realm roles exist (DOCTOR, NURSE, ADMIN, RECEPTIONIST, PHARMACIST, LAB_TECH)
 *   - `roles` is a default client scope of hims-app
 *   - the built-in `roles` client-scope mappers emit `realm_access.roles`
 *     and client roles into access token, ID token, AND userinfo
 *     (Keycloak defaults ship with id/userinfo disabled)
 *   - seed users exist and carry their realm role mapping
 *
 * Env: KC_URL (default http://localhost:8080), KC_ADMIN_USERNAME,
 * KC_ADMIN_PASSWORD, KC_REALM, KC_CLIENT_ID.
 * Seed passwords are local-dev only and can be overridden with
 * SEED_DOCTOR_PASSWORD / SEED_NURSE_PASSWORD / SEED_ADMIN_PASSWORD.
 * Passwords are only set when a user is created, never reset afterwards.
 */

const KC_URL = (process.env.KC_URL ?? "http://localhost:8080").replace(/\/$/, "");
const ADMIN_USER = process.env.KC_ADMIN_USERNAME ?? "admin";
const ADMIN_PASS = process.env.KC_ADMIN_PASSWORD ?? "admin";
const REALM = process.env.KC_REALM ?? "hims";
const CLIENT_ID = process.env.KC_CLIENT_ID ?? "hims-app";

const REALM_ROLES = [
  ["DOCTOR", "Attending physician"],
  ["NURSE", "Nursing staff"],
  ["ADMIN", "Hospital administrator"],
  ["RECEPTIONIST", "Front desk staff"],
  ["PHARMACIST", "Pharmacy staff"],
  ["LAB_TECH", "Diagnostics lab"],
];

const SEED_USERS = [
  {
    username: "doctor",
    email: "doctor@hims.local",
    firstName: "Arun",
    lastName: "Sharma",
    password: process.env.SEED_DOCTOR_PASSWORD ?? "doctor",
    role: "DOCTOR",
  },
  {
    username: "nurse",
    email: "nurse@hims.local",
    firstName: "Priya",
    lastName: "Nair",
    password: process.env.SEED_NURSE_PASSWORD ?? "nurse",
    role: "NURSE",
  },
  {
    username: "admin",
    email: "admin@hims.local",
    firstName: "Ravi",
    lastName: "Kumar",
    password: process.env.SEED_ADMIN_PASSWORD ?? "admin",
    role: "ADMIN",
  },
  {
    username: "reception",
    email: "reception@hims.local",
    firstName: "Meera",
    lastName: "Rajan",
    password: process.env.SEED_RECEPTION_PASSWORD ?? "reception",
    role: "RECEPTIONIST",
  },
  {
    username: "pharmacist",
    email: "pharmacist@hims.local",
    firstName: "Vikram",
    lastName: "Das",
    password: process.env.SEED_PHARMACIST_PASSWORD ?? "pharmacist",
    role: "PHARMACIST",
  },
  {
    username: "labtech",
    email: "labtech@hims.local",
    firstName: "Sana",
    lastName: "Fatima",
    password: process.env.SEED_LABTECH_PASSWORD ?? "labtech",
    role: "LAB_TECH",
  },
];

let adminToken = null;

async function raw(path, init = {}) {
  return fetch(`${KC_URL}${path}`, init);
}

async function getAdminToken() {
  const res = await fetch(
    `${KC_URL}/realms/master/protocol/openid-connect/token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "password",
        client_id: "admin-cli",
        username: ADMIN_USER,
        password: ADMIN_PASS,
      }),
    },
  );
  if (!res.ok) {
    throw new Error(`admin token request failed: ${res.status} ${await res.text()}`);
  }
  const body = await res.json();
  return body.access_token;
}

async function waitForToken(attempts = 20) {
  for (let i = 1; i <= attempts; i++) {
    try {
      return await getAdminToken();
    } catch (err) {
      console.log(`Keycloak not ready (attempt ${i}/${attempts}): ${err.message}`);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  throw new Error("Keycloak did not become ready in time");
}

async function api(path, init = {}) {
  const res = await raw(path, {
    ...init,
    headers: {
      Authorization: `Bearer ${adminToken}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  return res;
}

async function apiJson(path, init = {}) {
  const res = await api(path, init);
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`${init.method ?? "GET"} ${path} -> ${res.status}: ${text}`);
  }
  return text ? JSON.parse(text) : null;
}

async function ensureSslNone(realm) {
  const current = await apiJson(`/admin/realms/${realm}`);
  if (current.sslRequired === "none") {
    console.log(`realm ${realm}: sslRequired already NONE`);
    return;
  }
  await apiJson(`/admin/realms/${realm}`, {
    method: "PUT",
    body: JSON.stringify({ ...current, sslRequired: "none" }),
  });
  console.log(`realm ${realm}: sslRequired set to NONE`);
}

async function ensureRealmRoles() {
  for (const [name, description] of REALM_ROLES) {
    const existing = await api(`/admin/realms/${REALM}/roles/${name}`);
    if (existing.ok) continue;
    await apiJson(`/admin/realms/${REALM}/roles`, {
      method: "POST",
      body: JSON.stringify({ name, description }),
    });
    console.log(`role ${name}: created`);
  }
}

async function ensureClientDefaultRolesScope() {
  const clients = await apiJson(
    `/admin/realms/${REALM}/clients?clientId=${encodeURIComponent(CLIENT_ID)}`,
  );
  const client = clients[0];
  if (!client) throw new Error(`client ${CLIENT_ID} not found in realm ${REALM}`);
  const defaults = client.defaultClientScopes ?? [];
  if (defaults.includes("roles")) {
    console.log(`client ${CLIENT_ID}: 'roles' already a default scope`);
    return client;
  }
  const updated = await apiJson(`/admin/realms/${REALM}/clients/${client.id}`, {
    method: "PUT",
    body: JSON.stringify({
      ...client,
      defaultClientScopes: [...new Set([...defaults, "roles"])],
    }),
  });
  console.log(`client ${CLIENT_ID}: added 'roles' to default scopes`);
  return updated ?? client;
}

async function ensureClientPostLogoutUris() {
  const desired = (
    process.env.KC_POST_LOGOUT_REDIRECT_URIS ??
    "http://localhost:3000/login##http://127.0.0.1:3000/login"
  )
    .split("##")
    .map((s) => s.trim())
    .filter(Boolean);

  const clients = await apiJson(
    `/admin/realms/${REALM}/clients?clientId=${encodeURIComponent(CLIENT_ID)}`,
  );
  const client = clients[0];
  if (!client) throw new Error(`client ${CLIENT_ID} not found in realm ${REALM}`);

  const current = (client.attributes?.["post.logout.redirect.uris"] ?? "")
    .split("##")
    .map((s) => s.trim())
    .filter(Boolean);
  const missing = desired.filter((uri) => !current.includes(uri));
  if (missing.length === 0) {
    console.log(`client ${CLIENT_ID}: post-logout redirect URIs already registered`);
    return;
  }

  await apiJson(`/admin/realms/${REALM}/clients/${client.id}`, {
    method: "PUT",
    body: JSON.stringify({
      ...client,
      attributes: {
        ...(client.attributes ?? {}),
        "post.logout.redirect.uris": [...current, ...missing].join("##"),
      },
    }),
  });
  console.log(
    `client ${CLIENT_ID}: registered post-logout redirect URIs ${missing.join(", ")}`,
  );
}

async function ensureRolesScopeMappers() {
  const scopes = await apiJson(`/admin/realms/${REALM}/client-scopes`);
  const rolesScope = scopes.find((s) => s.name === "roles");
  if (!rolesScope) throw new Error("client scope 'roles' not found");

  const mappers = await apiJson(
    `/admin/realms/${REALM}/client-scopes/${rolesScope.id}/protocol-mappers/models`,
  );
  for (const mapper of mappers) {
    const claim = mapper.config?.["claim.name"] ?? "";
    const isRoleMapper =
      claim === "realm_access.roles" || claim.startsWith("resource_access.");
    if (!isRoleMapper) continue;

    const desired = {
      "access.token.claim": "true",
      "id.token.claim": "true",
      "userinfo.token.claim": "true",
      "introspection.token.claim": "true",
    };
    const needsUpdate = Object.entries(desired).some(
      ([key, value]) => mapper.config?.[key] !== value,
    );
    if (!needsUpdate) {
      console.log(`mapper '${mapper.name}': already emits ${claim} in all tokens`);
      continue;
    }
    await apiJson(
      `/admin/realms/${REALM}/client-scopes/${rolesScope.id}/protocol-mappers/models/${mapper.id}`,
      {
        method: "PUT",
        body: JSON.stringify({
          ...mapper,
          config: { ...mapper.config, ...desired },
        }),
      },
    );
    console.log(
      `mapper '${mapper.name}': now emits ${claim} in access token, ID token and userinfo`,
    );
  }
}

async function findUser(username) {
  const users = await apiJson(
    `/admin/realms/${REALM}/users?username=${encodeURIComponent(username)}&exact=true`,
  );
  return users.find((u) => u.username === username) ?? null;
}

async function ensureSeedUsers() {
  for (const seed of SEED_USERS) {
    let user = await findUser(seed.username);
    let created = false;

    if (!user) {
      await apiJson(`/admin/realms/${REALM}/users`, {
        method: "POST",
        body: JSON.stringify({
          username: seed.username,
          email: seed.email,
          firstName: seed.firstName,
          lastName: seed.lastName,
          enabled: true,
          emailVerified: true,
          credentials: [
            { type: "password", value: seed.password, temporary: false },
          ],
        }),
      });
      user = await findUser(seed.username);
      created = true;
      console.log(`user ${seed.username}: created`);
    } else if (
      !user.enabled ||
      !user.emailVerified ||
      user.email !== seed.email
    ) {
      await apiJson(`/admin/realms/${REALM}/users/${user.id}`, {
        method: "PUT",
        body: JSON.stringify({
          ...user,
          enabled: true,
          emailVerified: true,
          email: seed.email,
          firstName: seed.firstName,
          lastName: seed.lastName,
        }),
      });
      console.log(`user ${seed.username}: enabled/verified`);
    }

    const role = await apiJson(`/admin/realms/${REALM}/roles/${seed.role}`);
    const mappings = await apiJson(
      `/admin/realms/${REALM}/users/${user.id}/role-mappings/realm`,
    );
    if (!mappings.some((m) => m.name === seed.role)) {
      await apiJson(
        `/admin/realms/${REALM}/users/${user.id}/role-mappings/realm`,
        {
          method: "POST",
          body: JSON.stringify([
            { id: role.id, name: role.name, clientRole: false },
          ]),
        },
      );
      console.log(`user ${seed.username}: assigned realm role ${seed.role}`);
    } else {
      console.log(`user ${seed.username}: realm role ${seed.role} already assigned`);
    }
    void created;
  }
}

async function main() {
  adminToken = await waitForToken();
  console.log(`Keycloak bootstrap: converging realm '${REALM}' at ${KC_URL}`);

  await ensureSslNone("master");
  await ensureSslNone(REALM);
  await ensureRealmRoles();
  await ensureClientDefaultRolesScope();
  await ensureClientPostLogoutUris();
  await ensureRolesScopeMappers();
  await ensureSeedUsers();

  console.log("Keycloak bootstrap: done");
}

main().catch((err) => {
  console.error("Keycloak bootstrap failed:", err);
  process.exit(1);
});