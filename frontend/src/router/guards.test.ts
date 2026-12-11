import { describe, expect, it } from "vitest";

import { resolveGuard, safeRedirect } from "./guards";

const visitor = { isAuthenticated: false, role: null } as const;
const player = { isAuthenticated: true, role: "joueur" } as const;

function route(meta: Record<string, unknown>, fullPath = "/page", query = {}) {
  return { fullPath, meta, query };
}

describe("resolveGuard", () => {
  it("laisse passer une page publique", () => {
    expect(resolveGuard(route({}), visitor)).toBe(true);
  });

  it("redirige un visiteur vers la connexion en gardant la destination", () => {
    expect(resolveGuard(route({ requiresAuth: true }, "/compte"), visitor)).toEqual({
      name: "login",
      query: { redirect: "/compte" },
    });
  });

  it("laisse passer un utilisateur connecté sur une page protégée", () => {
    expect(resolveGuard(route({ requiresAuth: true }), player)).toBe(true);
  });

  it("refuse l'accès avec un mauvais rôle", () => {
    expect(resolveGuard(route({ roles: ["club"] }), player)).toEqual({ name: "forbidden" });
  });

  it("accepte l'accès avec le bon rôle", () => {
    expect(resolveGuard(route({ roles: ["joueur", "club"] }), player)).toBe(true);
  });

  it("exige la connexion avant de vérifier le rôle", () => {
    expect(resolveGuard(route({ roles: ["club"] }, "/clubs"), visitor)).toEqual({
      name: "login",
      query: { redirect: "/clubs" },
    });
  });

  it("renvoie un utilisateur connecté hors des pages réservées aux visiteurs", () => {
    expect(resolveGuard(route({ guestOnly: true }), player)).toBe("/");
    expect(
      resolveGuard(route({ guestOnly: true }, "/connexion", { redirect: "/compte" }), player),
    ).toBe("/compte");
  });
});

describe("safeRedirect", () => {
  it("accepte un chemin interne", () => {
    expect(safeRedirect("/compte?x=1")).toBe("/compte?x=1");
  });

  it.each(["https://evil.test", "//evil.test", "/\\evil.test", "compte", undefined, ["/a"]])(
    "retombe sur l'accueil pour %j",
    (value) => {
      expect(safeRedirect(value)).toBe("/");
    },
  );
});
