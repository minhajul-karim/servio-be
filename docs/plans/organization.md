# Organization module plan (Company → Brand → Store)

Status: approved (user, 2026-12-19) after grilling; step 1 done and committed 2026-12-20 (Opus check OK); step 2 done and committed 2026-12-20; step 3 done and committed 2026-12-20; step 4 done 2026-12-20 (uncommitted); all steps done

Goal: super admin can create and manage companies, their brands, and each brand's stores. This is the base the menu catalog (module 2) hangs on.

Branch: `feat/organization` (from `main`).

**Next chat needs to know:**
- Step 1 migration `20261220000000_add_brand_rename_restaurant_to_store` drops/re-adds columns (NOT NULL `store_id`); before merge run counts on Neon: `restaurants`, `menu_items`, `staff_assignments` = 0, no duplicate company names, no `users.selected_restaurant_id`. If not 0, hand-edit to RENAME.
- Deploy: old instance returns 500 on register/login//me for a few seconds after migrate runs; deploy at a quiet time.
- `/me` field is now `selectedStoreId` (frontend must regenerate `schema.d.ts`).
- `seed:admin` uses ts-node-dev (no ts-node installed); `scripts/tsconfig.json` exists for eslint; `tests/tsconfig.json` includes `../scripts`.
- Step 2 pattern to copy: `src/modules/company/` (routes/controller/service/schema/openapi); service maps Prisma P2002→409, P2003→409 (delete blocked), P2025→404; `tests/helpers/super-admin.ts` exports `superAdminToken()` and `userToken(role)`; add the new paths to `src/docs/openapi.ts` + a tag; mount in `moduleRouters` in `src/app.ts`.
- Step 3: `src/modules/brand/` copies company; create maps P2003→404 (parent missing), delete maps P2003→409; list filter via `validate(schema, "query")`. Step 4 repeats this with `brandId`, and delete is also blocked by staff assignments (P2003 covers it via Restrict FK).
- Step 4: `src/modules/store/` copies brand; store delete is blocked only by staff assignments (menu items cascade-delete with the store); `docs/frontend-handoff.md` has the super-admin section.

Study page: `/home/minhajul/Desktop/Claude docs/servio/backend/organization/study-organization.md` (outside the repo; one lesson added after each verified step).

Why this first: a menu item needs to belong to something (a brand) and be sold somewhere (a store). Without these tables there is nothing to attach a menu to.

Module 2 (not planned yet): the menu catalog. Super admin builds the catalog (name, image, sizes, crusts, spices, toppings); each store switches items on or off. Planned after this module ships.

---

## Decision 1: how do we add Brand and "store" to the schema?

Today the schema is Company → Restaurant. We need Company → Brand → Store.

|                    | A. Rename `Restaurant` to `Store`, add `Brand` between | B. Keep the name `Restaurant`, add `Brand` | C. Drop the tables and rebuild |
| ------------------ | ------------------------------------------------------ | ------------------------------------------ | ------------------------------ |
| Matches your words | Yes (company, brand, store)                            | No, two words for one idea                 | Yes                            |
| Existing data      | Tables are empty, nothing to lose                      | Same                                       | Same                           |
| Effort             | Low: rename in 3 places in `auth`                      | Lowest                                     | Same as A                      |

**Pick A.** One word per idea saves confusion later. The rename touches `auth.service.ts` and `User.selectedRestaurantId` (becomes `selectedStoreId`). B leaves a naming mismatch we'd fix later at higher cost. A and C end up the same since the tables are empty, but a plain migration is the normal way.

## Decision 2: who can manage companies, brands and stores?

|                    | A. Super admin only                    | B. Super admin + company owners (own company) | C. Super admin + managers per store |
| ------------------ | -------------------------------------- | --------------------------------------------- | ----------------------------------- |
| Schema change      | None                                   | Needs `Company.ownerId` (no owner link today) | None                                |
| Code per route     | `requireRole(SUPER_ADMIN)` only        | Role check plus an ownership check            | Role check plus an assignment check |
| Fits your thinking | Yes: super admin runs the whole panel  | Later                                         | Later                               |

**Pick A.** Simplest, and it is how you described the panel. The owner link and ownership checks become a clean follow-up module, so you learn "who owns this row" on its own.

## Decision 3: what happens when you delete something that has children?

|                      | A. Cascade (delete everything below) | B. Block with 409 if children exist | C. Soft delete (`deletedAt` flag) |
| -------------------- | ------------------------------------ | ----------------------------------- | --------------------------------- |
| Risk of data loss    | High: one click wipes a company      | None                                | None                              |
| Code                 | None (schema already cascades)       | One count check per delete          | A filter on every query           |
| Long-term cost       | Cheap, dangerous                     | Cheap                               | Every future query must remember  |

**Pick B.** "Delete company" fails with `409 Company still has brands` until you remove them first. C touches every future query, which is too much while learning. A is too dangerous. The DB-level cascade stays as a safety net.

## Decision 4: route shape

|                | A. Flat: `/api/companies`, `/api/brands?companyId=`, `/api/stores?brandId=` | B. Nested: `/api/companies/:id/brands/:id/stores` | C. Mixed: flat for read/update/delete, nested for create and list |
| -------------- | --------------------------------------------------------------------------- | ------------------------------------------------- | ----------------------------------------------------------------- |
| URL length     | Short, same pattern 3 times                                                 | Long, grows with depth                            | Two patterns to remember                                          |
| Parent check   | Parent id in body (create) or query (list)                                  | Parent id from the URL                            | Both                                                              |
| Fits menu next | Yes: `/api/menu-items?brandId=`                                             | Deep URLs                                         | Mixed                                                             |

**Pick A.** One pattern repeated three times is easier to learn and to copy for module 2. B's URLs get long fast.

---

## Routes (all require login + `SUPER_ADMIN`)

| Method | Path                 | What                                                    |
| ------ | -------------------- | ------------------------------------------------------- |
| POST   | `/api/companies`     | create `{ name }`                                       |
| GET    | `/api/companies`     | list all                                                |
| GET    | `/api/companies/:id` | one company                                             |
| PATCH  | `/api/companies/:id` | rename                                                  |
| DELETE | `/api/companies/:id` | 409 if it has brands                                    |
| same   | `/api/brands`        | create needs `{ companyId, name }`; list `?companyId=`  |
| same   | `/api/stores`        | create needs `{ brandId, name }`; list `?brandId=`      |

Errors: `400` bad input, `401` not logged in, `403` not super admin, `404` id or parent not found, `409` delete blocked.

## Steps (implementer, one per run; Sonnet runs them, per workflow)

1. **Schema + rename + seed script.** `[Opus check]` (changes the `/me` response, migration runs on production). Add `Brand` (`companyId`, `name`). Rename `Restaurant` → `Store` with a `brandId`. Rename `User.selectedRestaurantId` → `selectedStoreId` and `MenuItem.restaurantId` → `storeId` (mechanical; menu redesign is module 2). FKs: Brand→Company, Store→Brand and StaffAssignment→Store use `onDelete: Restrict`; `User.selectedStore` stays `SetNull`. Unique rules: `Company.name`, `@@unique([companyId, name])` on Brand, `@@unique([brandId, name])` on Store. Add `scripts/seed-admin.ts` + `pnpm seed:admin <email>`: promotes an existing user to `SUPER_ADMIN`, exits non-zero with a clear message if the email doesn't exist. Use a plain generated migration: nothing in the code ever inserts companies or restaurants (no seed, no create endpoint), so those tables are empty and there is nothing to preserve or backfill. Before merging, run `select count(*) from restaurants` on Neon to confirm; if it isn't 0, hand-edit the migration to use `RENAME` instead. Update the 3 `auth` references (`auth.service.ts:43` and one line in each of `sessions.test.ts` and `registration.test.ts`). Verify: migration applies, `pnpm check` and existing auth tests pass.
   **Learn:** Prisma schema and relations, migrations.
2. **Company CRUD.** Module folder `src/modules/company/` with the same files as `auth` (`routes`, `controller`, `service`, `schema`, `openapi`), mounted in `moduleRouters` with `generalRequestLimiter`. `name` trimmed, 1–100 chars; `:id` validated as UUID (400). PATCH changes `name` only. GET one returns the row without children. Lists return a plain array, no pagination. Prisma unique error (P2002) → 409 "Name already used"; FK-restrict error (P2003) on delete → 409. Tests in `tests/company/`: happy paths + 400, 401, 403, 404, 409. This step sets the pattern the next two copy.
   **Learn:** Express routing, zod validation, controller vs service split, role-based access, HTTP status codes.
3. **Brand CRUD.** Same pattern, plus "parent company must exist" (404) and list filter by `companyId`. Delete blocked if stores exist.
   **Learn:** foreign keys, query-string filters, 404 vs 409.
4. **Store CRUD.** Same pattern with `brandId`. Delete blocked if the store has staff assigned. Update `docs/frontend-handoff.md`.
   **Learn:** reusing a pattern, integration tests against a real DB.

Each step adds its routes to `/docs` (per-module `*.openapi.ts`); the existing guard test fails CI if a route is left undocumented.

## Frontend impact

- New super-admin screens: company list/form, brand list/form, store list/form. Pickers feed each other (choose company, then brands).
- `user.selectedRestaurantId` in the `/me` response becomes `selectedStoreId`. A breaking rename: after step 1 merges, regenerate `servio-fe/src/lib/api/schema.d.ts` and fix `features/auth/dal.test.ts` and `features/auth/actions.test.ts`.
- Delete buttons must show the 409 message ("remove its brands first").
- Endpoint details live at `/docs`; screen advice goes in `docs/frontend-handoff.md`.

## Skipped on purpose

- Pagination: lists return everything. Add it when a list can get big (shortcut: unbounded list, upgrade before real data).
- Owner and store-manager access (Decision 2, later module).
- Soft delete, images, addresses and opening hours for stores.

## Decisions log

| #   | Decision        | Chosen                                                                 |
| --- | --------------- | ---------------------------------------------------------------------- |
| 1   | Schema          | Rename `Restaurant` → `Store`, add `Brand` between (not keep name, not rebuild). Plain migration (tables empty; confirm on Neon). Picked (user, 2026-12-19) |
| 2   | Access          | Super admin only for all org CRUD (not owners, not store managers). Picked (user, 2026-12-19) |
| 3   | Delete          | Block with 409 when children exist (not cascade, not soft delete). Store delete also blocked by staff assignments; customers' selected store is cleared. Picked (user, 2026-12-19) |
| 4   | Route shape     | Flat routes with parent id in body/query (not nested, not mixed). Picked (user, 2026-12-19) |
| 6   | List response   | Plain JSON array, no pagination (not `{ items }` wrapper, not paginated now). Small test project; adding pagination later is a breaking change. Picked (user, 2026-12-19) |
| 7   | Duplicate names | Unique per parent (brand name per company, store name per brand) via DB unique rule → 409 (not allow duplicates, not globally unique). Picked (user, 2026-12-19) |
| 8   | Smaller defaults | Company names unique platform-wide; delete blocking via FK `Restrict` + error → 409 (no count check, race-free); P2002 → 409; PATCH name only (no moving between parents); GET one without children; `name` only, trimmed 1–100; non-UUID id → 400; seed script `scripts/seed-admin.ts`; role from token, demoted admin keeps access ≤15 min; general rate limiter; `MenuItem.restaurantId` → `storeId`; tests per module covering 400/401/403/404/409; branch `feat/organization`, one PR; step 1 `[Opus check]`. Picked (user, 2026-12-19) |
| 5   | First super admin | Seed script `pnpm seed:admin <email>` promotes an existing user (not manual SQL, not env-based auto-promote). Picked (user, 2026-12-19) |
