import { describe, expect, it } from "vitest";
import { prisma } from "../../src/common/prisma";
import { api, bodyOf } from "../helpers/request";
import { createVerifiedUser } from "../helpers/auth";
import { superAdminToken, userToken } from "../helpers/super-admin";

interface StoreBody {
  id: string;
  brandId: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";

let brandCounter = 0;

function auth(token: string) {
  return { Authorization: `Bearer ${token}` };
}

async function makeBrand(): Promise<string> {
  brandCounter += 1;
  const company = await prisma.company.create({
    data: { name: `Company ${brandCounter} ${Date.now()}` },
  });
  const brand = await prisma.brand.create({
    data: { companyId: company.id, name: `Brand ${brandCounter}` },
  });

  return brand.id;
}

async function createStore(token: string, brandId: string, name: string) {
  const res = await api().post("/api/stores").set(auth(token)).send({ brandId, name });

  return { res, body: bodyOf<StoreBody>(res) };
}

describe("store happy paths", () => {
  it("creates, gets, lists (ordered by name), renames and deletes", async () => {
    const token = await superAdminToken();
    const brandId = await makeBrand();
    const { res, body } = await createStore(token, brandId, "  Zeta  ");
    expect(res.status).toBe(201);
    expect(body.name).toBe("Zeta");
    expect(body.brandId).toBe(brandId);
    expect(Object.keys(body).sort()).toEqual(["brandId", "createdAt", "id", "name", "updatedAt"]);
    await createStore(token, brandId, "Alpha");

    const list = await api().get("/api/stores").set(auth(token));
    expect(list.status).toBe(200);
    expect(bodyOf<StoreBody[]>(list).map((b) => b.name)).toEqual(["Alpha", "Zeta"]);

    const one = await api().get(`/api/stores/${body.id}`).set(auth(token));
    expect(one.status).toBe(200);
    expect(bodyOf<StoreBody>(one)).toEqual(body);

    const patched = await api()
      .patch(`/api/stores/${body.id}`)
      .set(auth(token))
      .send({ name: " Omega " });
    expect(patched.status).toBe(200);
    expect(bodyOf<StoreBody>(patched).name).toBe("Omega");
    expect(bodyOf<StoreBody>(patched).brandId).toBe(brandId);

    const del = await api().delete(`/api/stores/${body.id}`).set(auth(token));
    expect(del.status).toBe(204);
    expect(del.text).toBe("");

    const gone = await api().get(`/api/stores/${body.id}`).set(auth(token));
    expect(gone.status).toBe(404);
  });

  it("returns an empty array when there are no stores", async () => {
    const token = await superAdminToken();
    const res = await api().get("/api/stores").set(auth(token));

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("filters the list by brandId", async () => {
    const token = await superAdminToken();
    const brandA = await makeBrand();
    const brandB = await makeBrand();
    await createStore(token, brandA, "A1");
    await createStore(token, brandB, "B1");

    const res = await api().get("/api/stores").query({ brandId: brandA }).set(auth(token));

    expect(res.status).toBe(200);
    expect(bodyOf<StoreBody[]>(res).map((b) => b.name)).toEqual(["A1"]);
  });

  it("ignores brandId on patch (the brand cannot change)", async () => {
    const token = await superAdminToken();
    const brandA = await makeBrand();
    const brandB = await makeBrand();
    const { body } = await createStore(token, brandA, "Acme");
    const res = await api()
      .patch(`/api/stores/${body.id}`)
      .set(auth(token))
      .send({ name: "Acme 2", brandId: brandB });

    expect(res.status).toBe(200);
    expect(bodyOf<StoreBody>(res).brandId).toBe(brandA);
  });
});

describe("store validation (400)", () => {
  it.each([
    ["missing name", { name: undefined }],
    ["empty name", { name: "" }],
    ["blank name", { name: "   " }],
    ["name over 100 chars", { name: "a".repeat(101) }],
    ["missing brandId", { brandId: undefined }],
    ["non-uuid brandId", { brandId: "not-a-uuid" }],
  ])("create rejects %s", async (_label, override) => {
    const token = await superAdminToken();
    const brandId = await makeBrand();
    const res = await api()
      .post("/api/stores")
      .set(auth(token))
      .send({ brandId, name: "Acme", ...override });

    expect(res.status).toBe(400);
  });

  it("accepts a 100 char name", async () => {
    const token = await superAdminToken();
    const { res } = await createStore(token, await makeBrand(), "a".repeat(100));

    expect(res.status).toBe(201);
  });

  it("patch rejects an empty or missing name", async () => {
    const token = await superAdminToken();
    const { body } = await createStore(token, await makeBrand(), "Acme");

    for (const payload of [{}, { name: "" }, { name: "a".repeat(101) }]) {
      const res = await api().patch(`/api/stores/${body.id}`).set(auth(token)).send(payload);
      expect(res.status).toBe(400);
    }
  });

  it("rejects a non-UUID id on get, patch and delete", async () => {
    const token = await superAdminToken();

    const get = await api().get("/api/stores/not-a-uuid").set(auth(token));
    const patch = await api().patch("/api/stores/not-a-uuid").set(auth(token)).send({ name: "X" });
    const del = await api().delete("/api/stores/not-a-uuid").set(auth(token));

    expect([get.status, patch.status, del.status]).toEqual([400, 400, 400]);
  });

  it("rejects a non-UUID brandId query on list", async () => {
    const token = await superAdminToken();
    const res = await api().get("/api/stores").query({ brandId: "nope" }).set(auth(token));

    expect(res.status).toBe(400);
  });
});

describe("store auth", () => {
  const routes = [
    ["post", "/api/stores"],
    ["get", "/api/stores"],
    ["get", `/api/stores/${UNKNOWN_ID}`],
    ["patch", `/api/stores/${UNKNOWN_ID}`],
    ["delete", `/api/stores/${UNKNOWN_ID}`],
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

describe("store not found (404)", () => {
  it("returns 404 for an unknown id on get, patch and delete", async () => {
    const token = await superAdminToken();

    const get = await api().get(`/api/stores/${UNKNOWN_ID}`).set(auth(token));
    const patch = await api()
      .patch(`/api/stores/${UNKNOWN_ID}`)
      .set(auth(token))
      .send({ name: "X" });
    const del = await api().delete(`/api/stores/${UNKNOWN_ID}`).set(auth(token));

    expect([get.status, patch.status, del.status]).toEqual([404, 404, 404]);
    expect(get.body).toEqual({ message: "Store not found" });
    expect(patch.body).toEqual({ message: "Store not found" });
    expect(del.body).toEqual({ message: "Store not found" });
  });

  it("returns 404 when creating under an unknown brand", async () => {
    const token = await superAdminToken();
    const { res } = await createStore(token, UNKNOWN_ID, "Acme");

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ message: "Brand not found" });
  });
});

describe("store conflicts (409)", () => {
  it("rejects a duplicate name in the same brand on create", async () => {
    const token = await superAdminToken();
    const brandId = await makeBrand();
    await createStore(token, brandId, "Acme");
    const { res } = await createStore(token, brandId, " Acme ");

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ message: "Name already used" });
  });

  it("allows the same name in a different brand", async () => {
    const token = await superAdminToken();
    await createStore(token, await makeBrand(), "Acme");
    const { res } = await createStore(token, await makeBrand(), "Acme");

    expect(res.status).toBe(201);
  });

  it("rejects a duplicate name in the same brand on patch", async () => {
    const token = await superAdminToken();
    const brandId = await makeBrand();
    await createStore(token, brandId, "Acme");
    const { body } = await createStore(token, brandId, "Other");
    const res = await api().patch(`/api/stores/${body.id}`).set(auth(token)).send({ name: "Acme" });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ message: "Name already used" });
  });

  it("allows patching a store to its own name", async () => {
    const token = await superAdminToken();
    const { body } = await createStore(token, await makeBrand(), "Acme");
    const res = await api().patch(`/api/stores/${body.id}`).set(auth(token)).send({ name: "Acme" });

    expect(res.status).toBe(200);
  });

  it("blocks delete while staff are assigned, and allows it after they are removed", async () => {
    const token = await superAdminToken();
    const { body } = await createStore(token, await makeBrand(), "Acme");
    const user = await createVerifiedUser();
    const assignment = await prisma.staffAssignment.create({
      data: { userId: user.id, storeId: body.id, role: "CHEF" },
    });

    const blocked = await api().delete(`/api/stores/${body.id}`).set(auth(token));
    expect(blocked.status).toBe(409);
    expect(blocked.body).toEqual({ message: "Store still has staff assigned" });

    await prisma.staffAssignment.delete({ where: { id: assignment.id } });
    const ok = await api().delete(`/api/stores/${body.id}`).set(auth(token));
    expect(ok.status).toBe(204);
  });
});
