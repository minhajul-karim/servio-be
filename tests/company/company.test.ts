import { describe, expect, it } from "vitest";
import { prisma } from "../../src/common/prisma";
import { api, bodyOf } from "../helpers/request";
import { superAdminToken, userToken } from "../helpers/super-admin";

interface CompanyBody {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";

function auth(token: string) {
  return { Authorization: `Bearer ${token}` };
}

async function createCompany(token: string, name: string) {
  const res = await api().post("/api/companies").set(auth(token)).send({ name });

  return { res, body: bodyOf<CompanyBody>(res) };
}

describe("company happy paths", () => {
  it("creates, gets, lists (ordered by name), renames and deletes", async () => {
    const token = await superAdminToken();
    const { res, body } = await createCompany(token, "  Zeta  ");
    expect(res.status).toBe(201);
    expect(body.name).toBe("Zeta");
    expect(Object.keys(body).sort()).toEqual(["createdAt", "id", "name", "updatedAt"]);
    await createCompany(token, "Alpha");

    const list = await api().get("/api/companies").set(auth(token));
    expect(list.status).toBe(200);
    expect(bodyOf<CompanyBody[]>(list).map((c) => c.name)).toEqual(["Alpha", "Zeta"]);

    const one = await api().get(`/api/companies/${body.id}`).set(auth(token));
    expect(one.status).toBe(200);
    expect(bodyOf<CompanyBody>(one)).toEqual(body);

    const patched = await api()
      .patch(`/api/companies/${body.id}`)
      .set(auth(token))
      .send({ name: " Omega " });
    expect(patched.status).toBe(200);
    expect(bodyOf<CompanyBody>(patched).name).toBe("Omega");

    const del = await api().delete(`/api/companies/${body.id}`).set(auth(token));
    expect(del.status).toBe(204);
    expect(del.text).toBe("");

    const gone = await api().get(`/api/companies/${body.id}`).set(auth(token));
    expect(gone.status).toBe(404);
  });

  it("returns an empty array when there are no companies", async () => {
    const token = await superAdminToken();
    const res = await api().get("/api/companies").set(auth(token));

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });
});

describe("company validation (400)", () => {
  it.each([
    ["missing name", {}],
    ["empty name", { name: "" }],
    ["blank name", { name: "   " }],
    ["name over 100 chars", { name: "a".repeat(101) }],
  ])("create rejects %s", async (_label, payload) => {
    const token = await superAdminToken();
    const res = await api().post("/api/companies").set(auth(token)).send(payload);

    expect(res.status).toBe(400);
  });

  it("accepts a 100 char name", async () => {
    const token = await superAdminToken();
    const { res } = await createCompany(token, "a".repeat(100));

    expect(res.status).toBe(201);
  });

  it("patch rejects an empty or missing name", async () => {
    const token = await superAdminToken();
    const { body } = await createCompany(token, "Acme");

    for (const payload of [{}, { name: "" }, { name: "a".repeat(101) }]) {
      const res = await api().patch(`/api/companies/${body.id}`).set(auth(token)).send(payload);
      expect(res.status).toBe(400);
    }
  });

  it("rejects a non-UUID id on get, patch and delete", async () => {
    const token = await superAdminToken();

    const get = await api().get("/api/companies/not-a-uuid").set(auth(token));
    const patch = await api()
      .patch("/api/companies/not-a-uuid")
      .set(auth(token))
      .send({ name: "X" });
    const del = await api().delete("/api/companies/not-a-uuid").set(auth(token));

    expect([get.status, patch.status, del.status]).toEqual([400, 400, 400]);
  });
});

describe("company auth", () => {
  const routes = [
    ["post", "/api/companies"],
    ["get", "/api/companies"],
    ["get", `/api/companies/${UNKNOWN_ID}`],
    ["patch", `/api/companies/${UNKNOWN_ID}`],
    ["delete", `/api/companies/${UNKNOWN_ID}`],
  ] as const;

  it.each(routes)("%s %s returns 401 without a token", async (method, path) => {
    const res = await api()[method](path).send({ name: "X" });

    expect(res.status).toBe(401);
  });

  it.each(routes)("%s %s returns 403 for a customer", async (method, path) => {
    const token = await userToken("CUSTOMER");
    const res = await api()[method](path).set(auth(token)).send({ name: "X" });

    expect(res.status).toBe(403);
  });
});

describe("company not found (404)", () => {
  it("returns 404 for an unknown id on get, patch and delete", async () => {
    const token = await superAdminToken();

    const get = await api().get(`/api/companies/${UNKNOWN_ID}`).set(auth(token));
    const patch = await api()
      .patch(`/api/companies/${UNKNOWN_ID}`)
      .set(auth(token))
      .send({ name: "X" });
    const del = await api().delete(`/api/companies/${UNKNOWN_ID}`).set(auth(token));

    expect([get.status, patch.status, del.status]).toEqual([404, 404, 404]);
    expect(get.body).toEqual({ message: "Company not found" });
    expect(patch.body).toEqual({ message: "Company not found" });
    expect(del.body).toEqual({ message: "Company not found" });
  });
});

describe("company conflicts (409)", () => {
  it("rejects a duplicate name on create", async () => {
    const token = await superAdminToken();
    await createCompany(token, "Acme");
    const { res } = await createCompany(token, " Acme ");

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ message: "Name already used" });
  });

  it("rejects a duplicate name on patch", async () => {
    const token = await superAdminToken();
    await createCompany(token, "Acme");
    const { body } = await createCompany(token, "Other");
    const res = await api()
      .patch(`/api/companies/${body.id}`)
      .set(auth(token))
      .send({ name: "Acme" });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ message: "Name already used" });
  });

  it("allows patching a company to its own name", async () => {
    const token = await superAdminToken();
    const { body } = await createCompany(token, "Acme");
    const res = await api()
      .patch(`/api/companies/${body.id}`)
      .set(auth(token))
      .send({ name: "Acme" });

    expect(res.status).toBe(200);
  });

  it("blocks delete while brands exist, and allows it after they are removed", async () => {
    const token = await superAdminToken();
    const { body } = await createCompany(token, "Acme");
    const brand = await prisma.brand.create({ data: { companyId: body.id, name: "Brand" } });

    const blocked = await api().delete(`/api/companies/${body.id}`).set(auth(token));
    expect(blocked.status).toBe(409);
    expect(blocked.body).toEqual({ message: "Company still has brands" });

    await prisma.brand.delete({ where: { id: brand.id } });
    const ok = await api().delete(`/api/companies/${body.id}`).set(auth(token));
    expect(ok.status).toBe(204);
  });
});
