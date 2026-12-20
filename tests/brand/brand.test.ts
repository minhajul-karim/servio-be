import { describe, expect, it } from "vitest";
import { prisma } from "../../src/common/prisma";
import { api, bodyOf } from "../helpers/request";
import { superAdminToken, userToken } from "../helpers/super-admin";

interface BrandBody {
  id: string;
  companyId: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";

let companyCounter = 0;

function auth(token: string) {
  return { Authorization: `Bearer ${token}` };
}

async function makeCompany(): Promise<string> {
  companyCounter += 1;
  const company = await prisma.company.create({
    data: { name: `Company ${companyCounter} ${Date.now()}` },
  });

  return company.id;
}

async function createBrand(token: string, companyId: string, name: string) {
  const res = await api().post("/api/brands").set(auth(token)).send({ companyId, name });

  return { res, body: bodyOf<BrandBody>(res) };
}

describe("brand happy paths", () => {
  it("creates, gets, lists (ordered by name), renames and deletes", async () => {
    const token = await superAdminToken();
    const companyId = await makeCompany();
    const { res, body } = await createBrand(token, companyId, "  Zeta  ");
    expect(res.status).toBe(201);
    expect(body.name).toBe("Zeta");
    expect(body.companyId).toBe(companyId);
    expect(Object.keys(body).sort()).toEqual(["companyId", "createdAt", "id", "name", "updatedAt"]);
    await createBrand(token, companyId, "Alpha");

    const list = await api().get("/api/brands").set(auth(token));
    expect(list.status).toBe(200);
    expect(bodyOf<BrandBody[]>(list).map((b) => b.name)).toEqual(["Alpha", "Zeta"]);

    const one = await api().get(`/api/brands/${body.id}`).set(auth(token));
    expect(one.status).toBe(200);
    expect(bodyOf<BrandBody>(one)).toEqual(body);

    const patched = await api()
      .patch(`/api/brands/${body.id}`)
      .set(auth(token))
      .send({ name: " Omega " });
    expect(patched.status).toBe(200);
    expect(bodyOf<BrandBody>(patched).name).toBe("Omega");
    expect(bodyOf<BrandBody>(patched).companyId).toBe(companyId);

    const del = await api().delete(`/api/brands/${body.id}`).set(auth(token));
    expect(del.status).toBe(204);
    expect(del.text).toBe("");

    const gone = await api().get(`/api/brands/${body.id}`).set(auth(token));
    expect(gone.status).toBe(404);
  });

  it("returns an empty array when there are no brands", async () => {
    const token = await superAdminToken();
    const res = await api().get("/api/brands").set(auth(token));

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("filters the list by companyId", async () => {
    const token = await superAdminToken();
    const companyA = await makeCompany();
    const companyB = await makeCompany();
    await createBrand(token, companyA, "A1");
    await createBrand(token, companyB, "B1");

    const res = await api().get("/api/brands").query({ companyId: companyA }).set(auth(token));

    expect(res.status).toBe(200);
    expect(bodyOf<BrandBody[]>(res).map((b) => b.name)).toEqual(["A1"]);
  });

  it("ignores companyId on patch (the company cannot change)", async () => {
    const token = await superAdminToken();
    const companyA = await makeCompany();
    const companyB = await makeCompany();
    const { body } = await createBrand(token, companyA, "Acme");
    const res = await api()
      .patch(`/api/brands/${body.id}`)
      .set(auth(token))
      .send({ name: "Acme 2", companyId: companyB });

    expect(res.status).toBe(200);
    expect(bodyOf<BrandBody>(res).companyId).toBe(companyA);
  });
});

describe("brand validation (400)", () => {
  it.each([
    ["missing name", { name: undefined }],
    ["empty name", { name: "" }],
    ["blank name", { name: "   " }],
    ["name over 100 chars", { name: "a".repeat(101) }],
    ["missing companyId", { companyId: undefined }],
    ["non-uuid companyId", { companyId: "not-a-uuid" }],
  ])("create rejects %s", async (_label, override) => {
    const token = await superAdminToken();
    const companyId = await makeCompany();
    const res = await api()
      .post("/api/brands")
      .set(auth(token))
      .send({ companyId, name: "Acme", ...override });

    expect(res.status).toBe(400);
  });

  it("accepts a 100 char name", async () => {
    const token = await superAdminToken();
    const { res } = await createBrand(token, await makeCompany(), "a".repeat(100));

    expect(res.status).toBe(201);
  });

  it("patch rejects an empty or missing name", async () => {
    const token = await superAdminToken();
    const { body } = await createBrand(token, await makeCompany(), "Acme");

    for (const payload of [{}, { name: "" }, { name: "a".repeat(101) }]) {
      const res = await api().patch(`/api/brands/${body.id}`).set(auth(token)).send(payload);
      expect(res.status).toBe(400);
    }
  });

  it("rejects a non-UUID id on get, patch and delete", async () => {
    const token = await superAdminToken();

    const get = await api().get("/api/brands/not-a-uuid").set(auth(token));
    const patch = await api().patch("/api/brands/not-a-uuid").set(auth(token)).send({ name: "X" });
    const del = await api().delete("/api/brands/not-a-uuid").set(auth(token));

    expect([get.status, patch.status, del.status]).toEqual([400, 400, 400]);
  });

  it("rejects a non-UUID companyId query on list", async () => {
    const token = await superAdminToken();
    const res = await api().get("/api/brands").query({ companyId: "nope" }).set(auth(token));

    expect(res.status).toBe(400);
  });
});

describe("brand auth", () => {
  const routes = [
    ["post", "/api/brands"],
    ["get", "/api/brands"],
    ["get", `/api/brands/${UNKNOWN_ID}`],
    ["patch", `/api/brands/${UNKNOWN_ID}`],
    ["delete", `/api/brands/${UNKNOWN_ID}`],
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

describe("brand not found (404)", () => {
  it("returns 404 for an unknown id on get, patch and delete", async () => {
    const token = await superAdminToken();

    const get = await api().get(`/api/brands/${UNKNOWN_ID}`).set(auth(token));
    const patch = await api()
      .patch(`/api/brands/${UNKNOWN_ID}`)
      .set(auth(token))
      .send({ name: "X" });
    const del = await api().delete(`/api/brands/${UNKNOWN_ID}`).set(auth(token));

    expect([get.status, patch.status, del.status]).toEqual([404, 404, 404]);
    expect(get.body).toEqual({ message: "Brand not found" });
    expect(patch.body).toEqual({ message: "Brand not found" });
    expect(del.body).toEqual({ message: "Brand not found" });
  });

  it("returns 404 when creating under an unknown company", async () => {
    const token = await superAdminToken();
    const { res } = await createBrand(token, UNKNOWN_ID, "Acme");

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ message: "Company not found" });
  });
});

describe("brand conflicts (409)", () => {
  it("rejects a duplicate name in the same company on create", async () => {
    const token = await superAdminToken();
    const companyId = await makeCompany();
    await createBrand(token, companyId, "Acme");
    const { res } = await createBrand(token, companyId, " Acme ");

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ message: "Name already used" });
  });

  it("allows the same name in a different company", async () => {
    const token = await superAdminToken();
    await createBrand(token, await makeCompany(), "Acme");
    const { res } = await createBrand(token, await makeCompany(), "Acme");

    expect(res.status).toBe(201);
  });

  it("rejects a duplicate name in the same company on patch", async () => {
    const token = await superAdminToken();
    const companyId = await makeCompany();
    await createBrand(token, companyId, "Acme");
    const { body } = await createBrand(token, companyId, "Other");
    const res = await api().patch(`/api/brands/${body.id}`).set(auth(token)).send({ name: "Acme" });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ message: "Name already used" });
  });

  it("allows patching a brand to its own name", async () => {
    const token = await superAdminToken();
    const { body } = await createBrand(token, await makeCompany(), "Acme");
    const res = await api().patch(`/api/brands/${body.id}`).set(auth(token)).send({ name: "Acme" });

    expect(res.status).toBe(200);
  });

  it("blocks delete while stores exist, and allows it after they are removed", async () => {
    const token = await superAdminToken();
    const { body } = await createBrand(token, await makeCompany(), "Acme");
    const store = await prisma.store.create({ data: { brandId: body.id, name: "Store" } });

    const blocked = await api().delete(`/api/brands/${body.id}`).set(auth(token));
    expect(blocked.status).toBe(409);
    expect(blocked.body).toEqual({ message: "Brand still has stores" });

    await prisma.store.delete({ where: { id: store.id } });
    const ok = await api().delete(`/api/brands/${body.id}`).set(auth(token));
    expect(ok.status).toBe(204);
  });
});
