import { z } from "zod";
import { jsonError, jsonResponse } from "../../docs/components";
import {
  createStoreSchema,
  updateStoreSchema,
  listStoresQuerySchema,
  storeIdParamsSchema,
} from "./store.schema";

const StoreSchema = z
  .object({
    id: z.uuid().meta({ example: "5d2a8c4e-1b7f-4a63-8e90-2c4d6f8a0b1c" }),
    brandId: z.uuid().meta({ example: "0b6f1c2e-6a3d-4f0e-9c1a-3d5e7f9a1b2c" }),
    name: z.string().meta({ example: "Downtown" }),
    createdAt: z.iso.datetime().meta({ example: "2026-12-20T10:00:00.000Z" }),
    updatedAt: z.iso.datetime().meta({ example: "2026-12-20T10:00:00.000Z" }),
  })
  .meta({ id: "Store" });

const security = [{ bearerAuth: [] }];

const unauthorized = jsonError("Missing or invalid access token");

const forbidden = jsonError("Not a SUPER_ADMIN");

const rateLimited = jsonError("Too many requests (RATE_LIMITED)");

const notFound = jsonError("Store not found");

const validation = (extra = "") => jsonError(`Validation failed${extra}`);

export const storePaths = {
  "/api/stores": {
    post: {
      summary: "Create a store",
      description:
        "SUPER_ADMIN only. Store names are unique within a brand. Fails with 404 if the brand does not exist.",
      tags: ["Stores"],
      security,
      requestBody: { content: { "application/json": { schema: createStoreSchema } } },
      responses: {
        "201": jsonResponse("Store created", StoreSchema),
        "400": validation(),
        "401": unauthorized,
        "403": forbidden,
        "404": jsonError("Brand not found"),
        "409": jsonError("Name already used"),
        "429": rateLimited,
      },
    },
    get: {
      summary: "List stores",
      description:
        "SUPER_ADMIN only. A plain array ordered by name, with no pagination. Pass `brandId` to list one brand's stores.",
      tags: ["Stores"],
      security,
      requestParams: { query: listStoresQuerySchema },
      responses: {
        "200": jsonResponse("The stores", z.array(StoreSchema)),
        "400": validation(", or brandId is not a UUID"),
        "401": unauthorized,
        "403": forbidden,
        "429": rateLimited,
      },
    },
  },
  "/api/stores/{id}": {
    get: {
      summary: "Get a store",
      description: "SUPER_ADMIN only. Returns the store.",
      tags: ["Stores"],
      security,
      requestParams: { path: storeIdParamsSchema },
      responses: {
        "200": jsonResponse("The store", StoreSchema),
        "400": validation(", or the id is not a UUID"),
        "401": unauthorized,
        "403": forbidden,
        "404": notFound,
        "429": rateLimited,
      },
    },
    patch: {
      summary: "Rename a store",
      description:
        "SUPER_ADMIN only. Only `name` can change; a store cannot move to another brand.",
      tags: ["Stores"],
      security,
      requestParams: { path: storeIdParamsSchema },
      requestBody: { content: { "application/json": { schema: updateStoreSchema } } },
      responses: {
        "200": jsonResponse("The updated store", StoreSchema),
        "400": validation(", or the id is not a UUID"),
        "401": unauthorized,
        "403": forbidden,
        "404": notFound,
        "409": jsonError("Name already used"),
        "429": rateLimited,
      },
    },
    delete: {
      summary: "Delete a store",
      description:
        "SUPER_ADMIN only. Fails with 409 while staff are still assigned to the store: remove the assignments first.",
      tags: ["Stores"],
      security,
      requestParams: { path: storeIdParamsSchema },
      responses: {
        "204": { description: "Deleted. No body." },
        "400": validation(", or the id is not a UUID"),
        "401": unauthorized,
        "403": forbidden,
        "404": notFound,
        "409": jsonError("Store still has staff assigned"),
        "429": rateLimited,
      },
    },
  },
};
