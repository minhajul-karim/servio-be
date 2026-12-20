import { z } from "zod";
import { jsonError, jsonResponse } from "../../docs/components";
import {
  createBrandSchema,
  updateBrandSchema,
  listBrandsQuerySchema,
  brandIdParamsSchema,
} from "./brand.schema";

const BrandSchema = z
  .object({
    id: z.uuid().meta({ example: "5d2a8c4e-1b7f-4a63-8e90-2c4d6f8a0b1c" }),
    companyId: z.uuid().meta({ example: "0b6f1c2e-6a3d-4f0e-9c1a-3d5e7f9a1b2c" }),
    name: z.string().meta({ example: "Acme Burgers" }),
    createdAt: z.iso.datetime().meta({ example: "2026-12-20T10:00:00.000Z" }),
    updatedAt: z.iso.datetime().meta({ example: "2026-12-20T10:00:00.000Z" }),
  })
  .meta({ id: "Brand" });

const security = [{ bearerAuth: [] }];

const unauthorized = jsonError("Missing or invalid access token");

const forbidden = jsonError("Not a SUPER_ADMIN");

const rateLimited = jsonError("Too many requests (RATE_LIMITED)");

const notFound = jsonError("Brand not found");

const validation = (extra = "") => jsonError(`Validation failed${extra}`);

export const brandPaths = {
  "/api/brands": {
    post: {
      summary: "Create a brand",
      description:
        "SUPER_ADMIN only. Brand names are unique within a company. Fails with 404 if the company does not exist.",
      tags: ["Brands"],
      security,
      requestBody: { content: { "application/json": { schema: createBrandSchema } } },
      responses: {
        "201": jsonResponse("Brand created", BrandSchema),
        "400": validation(),
        "401": unauthorized,
        "403": forbidden,
        "404": jsonError("Company not found"),
        "409": jsonError("Name already used"),
        "429": rateLimited,
      },
    },
    get: {
      summary: "List brands",
      description:
        "SUPER_ADMIN only. A plain array ordered by name, with no pagination. Pass `companyId` to list one company's brands.",
      tags: ["Brands"],
      security,
      requestParams: { query: listBrandsQuerySchema },
      responses: {
        "200": jsonResponse("The brands", z.array(BrandSchema)),
        "400": validation(", or companyId is not a UUID"),
        "401": unauthorized,
        "403": forbidden,
        "429": rateLimited,
      },
    },
  },
  "/api/brands/{id}": {
    get: {
      summary: "Get a brand",
      description: "SUPER_ADMIN only. Returns the brand without its stores.",
      tags: ["Brands"],
      security,
      requestParams: { path: brandIdParamsSchema },
      responses: {
        "200": jsonResponse("The brand", BrandSchema),
        "400": validation(", or the id is not a UUID"),
        "401": unauthorized,
        "403": forbidden,
        "404": notFound,
        "429": rateLimited,
      },
    },
    patch: {
      summary: "Rename a brand",
      description:
        "SUPER_ADMIN only. Only `name` can change; a brand cannot move to another company.",
      tags: ["Brands"],
      security,
      requestParams: { path: brandIdParamsSchema },
      requestBody: { content: { "application/json": { schema: updateBrandSchema } } },
      responses: {
        "200": jsonResponse("The updated brand", BrandSchema),
        "400": validation(", or the id is not a UUID"),
        "401": unauthorized,
        "403": forbidden,
        "404": notFound,
        "409": jsonError("Name already used"),
        "429": rateLimited,
      },
    },
    delete: {
      summary: "Delete a brand",
      description:
        "SUPER_ADMIN only. Fails with 409 while the brand still has stores: remove the stores first.",
      tags: ["Brands"],
      security,
      requestParams: { path: brandIdParamsSchema },
      responses: {
        "204": { description: "Deleted. No body." },
        "400": validation(", or the id is not a UUID"),
        "401": unauthorized,
        "403": forbidden,
        "404": notFound,
        "409": jsonError("Brand still has stores"),
        "429": rateLimited,
      },
    },
  },
};
