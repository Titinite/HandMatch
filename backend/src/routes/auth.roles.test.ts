import request from "supertest";
import { describe, expect, it, vi } from "vitest";

import { createApp } from "../app.js";
import { createUser } from "../repositories/user.repository.js";

vi.mock("../repositories/user.repository.js", () => ({
  createUser: vi.fn(),
  findUserByEmail: vi.fn(),
  findUserById: vi.fn(),
}));

describe("POST /api/v1/auth/register : rôles refusés", () => {
  it.each(["club", "admin", "joueur", "entraineur", "benevole"])(
    "refuse le rôle %s",
    async (role) => {
      const response = await request(createApp())
        .post("/api/v1/auth/register")
        .send({ email: "test@exemple.fr", password: "un-mot-de-passe-solide", role });

      expect(response.status).toBe(400);
      expect(response.body.code).toBe("VALIDATION_ERROR");
      expect(createUser).not.toHaveBeenCalled();
    },
  );
});
