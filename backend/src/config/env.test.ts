import { describe, expect, it } from "vitest";

import { parseConfig } from "./env.js";

const validEnv = {
  DATABASE_URL: "postgres://user:secret@db:5432/handmatch",
  JWT_SECRET: "a-secret-of-at-least-32-characters-ok",
};

describe("parseConfig", () => {
  it("applique les valeurs par défaut", () => {
    expect(parseConfig(validEnv)).toMatchObject({
      NODE_ENV: "development",
      PORT: 3000,
      LOG_LEVEL: "info",
      SESSION_DURATION_DAYS: 7,
      CORS_ORIGINS: [],
      TRUST_PROXY_HOPS: 0,
    });
  });

  it("convertit le port en nombre", () => {
    expect(parseConfig({ ...validEnv, PORT: "8080" }).PORT).toBe(8080);
  });

  it("refuse une configuration sans DATABASE_URL", () => {
    expect(() => parseConfig({ JWT_SECRET: validEnv.JWT_SECRET })).toThrow("DATABASE_URL");
  });

  it("refuse un secret JWT trop court", () => {
    expect(() => parseConfig({ ...validEnv, JWT_SECRET: "trop-court" })).toThrow("JWT_SECRET");
  });

  it("refuse un NODE_ENV inconnu", () => {
    expect(() => parseConfig({ ...validEnv, NODE_ENV: "staging" })).toThrow("NODE_ENV");
  });

  it("accepte les valeurs d'exemple en développement", () => {
    const env = {
      DATABASE_URL: "postgres://handmatch:change-me@db:5432/handmatch",
      JWT_SECRET: "change-me-dev-only-secret-at-least-32-chars",
    };

    expect(() => parseConfig(env)).not.toThrow();
  });

  it("refuse la valeur d'exemple de la base en production", () => {
    const env = {
      ...validEnv,
      NODE_ENV: "production",
      DATABASE_URL: "postgres://handmatch:change-me@db:5432/handmatch",
    };

    expect(() => parseConfig(env)).toThrow("DATABASE_URL");
  });

  it("refuse la valeur d'exemple du secret JWT en production", () => {
    const env = {
      ...validEnv,
      NODE_ENV: "production",
      JWT_SECRET: "change-me-dev-only-secret-at-least-32-chars",
    };

    expect(() => parseConfig(env)).toThrow("JWT_SECRET");
  });

  it("découpe la liste des origines CORS", () => {
    const env = { ...validEnv, CORS_ORIGINS: "https://app.exemple.fr, http://localhost:5173" };

    expect(parseConfig(env).CORS_ORIGINS).toEqual([
      "https://app.exemple.fr",
      "http://localhost:5173",
    ]);
  });

  it("refuse une origine CORS mal formée", () => {
    const env = { ...validEnv, CORS_ORIGINS: "https://app.exemple.fr/" };

    expect(() => parseConfig(env)).toThrow("CORS_ORIGINS");
  });

  it("refuse une origine CORS en http en production", () => {
    const env = { ...validEnv, NODE_ENV: "production", CORS_ORIGINS: "http://app.exemple.fr" };

    expect(() => parseConfig(env)).toThrow("CORS_ORIGINS");
  });
});
