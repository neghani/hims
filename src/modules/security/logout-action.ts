"use server";

import { cookies } from "next/headers";
import { getToken } from "next-auth/jwt";
import { redirect } from "next/navigation";
import { signOut } from "@/auth";
import { buildKeycloakLogoutUrl } from "./keycloak-config";

/**
 * Pure logout: ends BOTH the Auth.js session and the Keycloak SSO session.
 *
 * Clearing only the Auth.js cookie (plain `signOut`) leaves the Keycloak
 * browser session alive, so the next "Continue with Keycloak" silently
 * signs the same user back in. Instead we:
 *   1. read the stored Keycloak ID token from the session JWT (server-only),
 *   2. clear the Auth.js session cookie via `signOut({ redirect: false })`,
 *   3. redirect to Keycloak's end-session endpoint, which terminates the
 *      SSO session and 302s back to `<AUTH_URL>/login`.
 */
export async function logoutAction() {
  const store = await cookies();
  const cookieHeader = store
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");

  const token = await getToken({
    req: { headers: new Headers({ cookie: cookieHeader }) },
    secret: process.env.AUTH_SECRET,
    secureCookie: (process.env.AUTH_URL ?? "").startsWith("https://"),
  }).catch(() => null);

  const idToken =
    typeof token?.idToken === "string" ? token.idToken : undefined;

  const logoutUrl = buildKeycloakLogoutUrl(idToken);
  if (process.env.AUTH_DEBUG_ROLES === "true") {
    console.log(
      "[auth] logout",
      JSON.stringify({
        cookieNames: store.getAll().map((c) => c.name),
        tokenFound: token != null,
        tokenKeys: token ? Object.keys(token) : [],
        hasIdToken: Boolean(idToken),
        logoutHost: new URL(logoutUrl).host,
        usingHint: Boolean(idToken),
      }),
    );
  }

  await signOut({ redirectTo: "/login", redirect: false });
  redirect(logoutUrl);
}