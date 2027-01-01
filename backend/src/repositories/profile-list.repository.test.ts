import { beforeEach, describe, expect, it, vi } from "vitest";

import { findPublicProfiles } from "./profile-list.repository.js";

const mocks = vi.hoisted(() => ({
  query: vi.fn<(sql: string, values?: unknown[]) => Promise<{ rows: unknown[] }>>(),
}));

vi.mock("../db/pool.js", () => ({ pool: { query: mocks.query } }));

const FILTERS = {
  role: null,
  onlyAvailable: false,
  viewerUserId: "u1",
  today: "2026-12-31",
  limit: 12,
  offset: 24,
} as const;

beforeEach(() => {
  mocks.query.mockReset();
  mocks.query.mockImplementation((sql) =>
    Promise.resolve({ rows: sql.includes("count(*)") ? [{ total: 30 }] : [] }),
  );
});

describe("findPublicProfiles", () => {
  it("ne lit ni le nom de famille, ni l'email, ni le téléphone", async () => {
    await findPublicProfiles(FILTERS);

    const sql = mocks.query.mock.calls.map(([text]) => text).join("\n");
    const selected = sql.slice(
      0,
      sql.indexOf("FROM profiles p\n       JOIN users u ON u.id = p.user_id\n       LEFT"),
    );
    expect(selected).not.toMatch(/last_name|email|password|phone/);
  });

  it("ne garde que les profils actifs et majeurs, dans les deux requêtes", async () => {
    await findPublicProfiles(FILTERS);

    expect(mocks.query).toHaveBeenCalledTimes(2);
    for (const [sql, values] of mocks.query.mock.calls) {
      expect(sql).toContain("p.status = 'actif'");
      expect(sql).toContain("make_interval(years => $2)");
      expect(values?.slice(0, 2)).toEqual(["2026-12-31", 18]);
    }
  });

  it("ajoute les filtres de type et de disponibilité", async () => {
    await findPublicProfiles({ ...FILTERS, role: "benevole", onlyAvailable: true });

    const [sql, values] = mocks.query.mock.calls[0] ?? [];
    expect(sql).toContain("u.role = $3");
    expect(sql).toContain("p.is_available");
    expect(values).toEqual(["2026-12-31", 18, "benevole"]);
  });

  it("trie les disponibles d'abord, puis les plus récents", async () => {
    await findPublicProfiles(FILTERS);

    const listSql = mocks.query.mock.calls.find(([sql]) => sql.includes("ORDER BY"))?.[0];
    expect(listSql).toContain("ORDER BY p.is_available DESC, p.created_at DESC, p.id");
  });

  it("transmet le compte qui consulte, la limite et le décalage en paramètres", async () => {
    await findPublicProfiles(FILTERS);

    const listCall = mocks.query.mock.calls.find(([sql]) => sql.includes("ORDER BY"));
    expect(listCall?.[1]).toEqual(["2026-12-31", 18, "u1", 12, 24]);
    expect(listCall?.[0]).toContain("cl.user_id = $3");
    expect(listCall?.[0]).toContain("LIMIT $4 OFFSET $5");
  });

  it("renvoie le total", async () => {
    await expect(findPublicProfiles(FILTERS)).resolves.toEqual({ items: [], total: 30 });
  });
});
