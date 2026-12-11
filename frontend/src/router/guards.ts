import type { RouteLocationNormalized, RouteLocationRaw } from "vue-router";

import type { Role } from "@/domain/roles";

export interface GuardState {
  isAuthenticated: boolean;
  role: Role | null;
}

/** N'accepte qu'un chemin interne : empêche une redirection vers un autre site. */
export function safeRedirect(value: unknown): string {
  const isInternal =
    typeof value === "string" &&
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !value.startsWith("/\\");
  return isInternal ? value : "/";
}

/** Décide si la navigation est autorisée ; sinon, retourne la destination de remplacement. */
export function resolveGuard(
  to: Pick<RouteLocationNormalized, "fullPath" | "meta" | "query">,
  state: GuardState,
): true | RouteLocationRaw {
  if (to.meta.guestOnly && state.isAuthenticated) {
    return safeRedirect(to.query.redirect);
  }

  const needsAuth = to.meta.requiresAuth === true || to.meta.roles !== undefined;
  if (needsAuth && !state.isAuthenticated) {
    return { name: "login", query: { redirect: to.fullPath } };
  }

  if (to.meta.roles && (state.role === null || !to.meta.roles.includes(state.role))) {
    return { name: "forbidden" };
  }

  return true;
}
