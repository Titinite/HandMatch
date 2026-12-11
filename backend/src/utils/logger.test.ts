import { describe, expect, it } from "vitest";

import { createLogger } from "./logger.js";

function captureLogger() {
  const lines: string[] = [];
  const logger = createLogger(
    { level: "info" },
    {
      write: (line: string) => {
        lines.push(line);
      },
    },
  );
  return { logger, output: () => lines.join("") };
}

describe("logger", () => {
  it("n'écrit pas le détail des erreurs PostgreSQL, qui contient l'email", () => {
    const { logger, output } = captureLogger();
    const dbError = Object.assign(
      new Error('duplicate key value violates unique constraint "users_email_key"'),
      { code: "23505", detail: "Key (email)=(jean@exemple.fr) already exists." },
    );

    logger.error({ err: dbError }, "échec");

    expect(output()).toContain("23505");
    expect(output()).not.toContain("jean@exemple.fr");
  });

  it("masque les champs sensibles", () => {
    const { logger, output } = captureLogger();

    logger.info(
      {
        user: {
          email: "jean@exemple.fr",
          password: "mot-de-passe-secret",
          token: "jeton-secret-xyz",
        },
      },
      "test",
    );

    expect(output()).not.toContain("jean@exemple.fr");
    expect(output()).not.toContain("mot-de-passe-secret");
    expect(output()).not.toContain("jeton-secret-xyz");
  });
});
