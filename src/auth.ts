import NextAuth from "next-auth";
import Keycloak from "next-auth/providers/keycloak";
import { resolveKeycloakOidcEndpoints } from "@/modules/security/keycloak-config";
import {
  decodeJwtPayload,
  extractAppRoles,
  resolveAppRoles,
  type AppRole,
} from "@/modules/security/keycloak-roles";
import { hasAnyAppRole } from "@/modules/security/rbac";

const keycloakOidc = resolveKeycloakOidcEndpoints();

export type { AppRole };

declare module "next-auth" {
  interface Session {
    roles: AppRole[];
    employeeId?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    /** Keycloak ID token, kept server-side only for RP-initiated logout. */
    idToken?: string;
    roles?: AppRole[];
    employeeId?: string;
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Keycloak({
      clientId: process.env.AUTH_KEYCLOAK_ID!,
      clientSecret: process.env.AUTH_KEYCLOAK_SECRET!,
      issuer: keycloakOidc.issuer,
      wellKnown: keycloakOidc.wellKnown,
      token: keycloakOidc.token,
      userinfo: keycloakOidc.userinfo,
      jwks_endpoint: keycloakOidc.jwks,
      authorization: {
        url: keycloakOidc.authorization,
        // `roles` must be requested explicitly — do not rely on it only
        // being a default client scope in Keycloak.
        params: { scope: "openid email profile roles" },
      },
    }),
  ],
  callbacks: {
    async signIn() {
      // Always allow the session to be issued (the JWT callback stores the
      // Keycloak ID token and resolved roles). Authorization is enforced by
      // middleware + guards: a session with no HIMS roles is blocked from
      // every module and lands on /unauthorized, where pure sign-out
      // (with the stored ID token hint) remains available. Denying here
      // instead would discard the ID token and trap the user in a
      // Keycloak SSO session that cannot be cleanly ended.
      return true;
    },
    async jwt({ token, profile, account }) {
      if (account) {
        const profileClaims = (profile ?? {}) as Record<string, unknown>;
        const email =
          (profileClaims.email as string | undefined) ??
          token.email ??
          undefined;
        const roles = resolveAppRoles({
          profile: profileClaims,
          accessToken: account.access_token,
          idToken: account.id_token,
          email,
        });
        token.roles = roles;
        // Stored only in the encrypted session JWT (never exposed via the
        // session callback) so logout can send it as `id_token_hint` to
        // Keycloak's end-session endpoint.
        if (account.id_token) {
          token.idToken = account.id_token;
        }

        if (process.env.AUTH_DEBUG_ROLES === "true") {
          console.log(
            "[auth] roles-resolved",
            JSON.stringify({
              email: email ?? null,
              fromProfile: extractAppRoles(profileClaims),
              fromAccessToken: account.access_token
                ? extractAppRoles(decodeJwtPayload(account.access_token) ?? {})
                : [],
              fromIdToken: account.id_token
                ? extractAppRoles(decodeJwtPayload(account.id_token) ?? {})
                : [],
              finalRoles: roles,
              demoFallback:
                process.env.AUTH_DEMO_ROLE_FALLBACK === "true" &&
                roles.length > 0,
            }),
          );
        }

        if (hasAnyAppRole(roles)) {
          const sub =
            (profileClaims.sub as string | undefined) ??
            account.providerAccountId ??
            token.sub!;

          const { syncEmployeeFromOidc } = await import(
            "@/modules/security/employee-sync"
          );
          token.employeeId = await syncEmployeeFromOidc({
            sub,
            email: email ?? "",
            firstName: (profileClaims.given_name as string) ?? "User",
            lastName: (profileClaims.family_name as string) ?? "",
            roles,
          });
        } else {
          token.roles = [];
          delete token.employeeId;
        }
      }
      return token;
    },
    async session({ session, token }) {
      session.roles = (token.roles as AppRole[]) ?? [];
      session.employeeId = token.employeeId as string | undefined;
      return session;
    },
  },
  pages: {
    signIn: "/login",
    error: "/unauthorized",
  },
  trustHost: process.env.AUTH_TRUST_HOST === "true",
});