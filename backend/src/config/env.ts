import { z } from "zod";

const EXAMPLE_SECRET = "change-me";

function isOrigin(value: string): boolean {
  try {
    return new URL(value).origin === value;
  } catch {
    return false;
  }
}

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .default("info"),
    DATABASE_URL: z.string().min(1),
    JWT_SECRET: z.string().min(32, "doit contenir au moins 32 caractères"),
    SESSION_DURATION_DAYS: z.coerce.number().int().min(1).max(30).default(7),
    // Origines autorisées par CORS, séparées par des virgules (vide : aucune origine tierce).
    CORS_ORIGINS: z
      .string()
      .default("")
      .transform((value) =>
        value
          .split(",")
          .map((origin) => origin.trim())
          .filter((origin) => origin !== ""),
      )
      .refine((origins) => origins.every(isOrigin), {
        message: "origines invalides (format attendu : https://exemple.fr, sans slash final)",
      }),
    // Nombre de proxys de confiance devant l'API (pour lire la vraie IP du client).
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  })
  .refine((env) => !(env.NODE_ENV === "production" && env.DATABASE_URL.includes(EXAMPLE_SECRET)), {
    path: ["DATABASE_URL"],
    message: `ne doit pas contenir la valeur d'exemple « ${EXAMPLE_SECRET} » en production`,
  })
  .refine((env) => !(env.NODE_ENV === "production" && env.JWT_SECRET.includes(EXAMPLE_SECRET)), {
    path: ["JWT_SECRET"],
    message: `ne doit pas contenir la valeur d'exemple « ${EXAMPLE_SECRET} » en production`,
  })
  .refine(
    (env) =>
      !(env.NODE_ENV === "production" && env.CORS_ORIGINS.some((o) => !o.startsWith("https://"))),
    { path: ["CORS_ORIGINS"], message: "doit n'utiliser que des origines https en production" },
  );

export type Config = z.infer<typeof envSchema>;

/** Valide un jeu de variables d'environnement ; lève une erreur lisible si invalide. */
export function parseConfig(source: Record<string, string | undefined>): Config {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join(".")} : ${issue.message}`)
      .join("\n");
    throw new Error(`Configuration invalide :\n${problems}`);
  }

  return result.data;
}

// Évaluée une seule fois au chargement : le serveur refuse de démarrer si une variable manque.
export const config: Readonly<Config> = Object.freeze(parseConfig(process.env));
