import { z } from "zod";
import { jsonError, jsonResponse } from "../../docs/components";
import { createCompanySchema, updateCompanySchema, companyIdParamsSchema } from "./company.schema";

const CompanySchema = z
  .object({
    id: z.uuid().meta({ example: "0b6f1c2e-6a3d-4f0e-9c1a-3d5e7f9a1b2c" }),
    name: z.string().meta({ example: "Acme Foods" }),
    createdAt: z.iso.datetime().meta({ example: "2026-12-20T10:00:00.000Z" }),
    updatedAt: z.iso.datetime().meta({ example: "2026-12-20T10:00:00.000Z" }),
  })
  .meta({ id: "Company" });

const security = [{ bearerAuth: [] }];

const unauthorized = jsonError("Missing or invalid access token");

const forbidden = jsonError("Not a SUPER_ADMIN");

const rateLimited = jsonError("Too many requests (RATE_LIMITED)");

const notFound = jsonError("Company not found");

const validation = (extra = "") => jsonError(`Validation failed${extra}`);

export const companyPaths = {
  "/api/companies": {
    post: {
      summary: "Create a company",
      description: "SUPER_ADMIN only. Company names are unique across the platform.",
      tags: ["Companies"],
      security,
      requestBody: { content: { "application/json": { schema: createCompanySchema } } },
      responses: {
        "201": jsonResponse("Company created", CompanySchema),
        "400": validation(),
        "401": unauthorized,
        "403": forbidden,
        "409": jsonError("Name already used"),
        "429": rateLimited,
      },
    },
    get: {
      summary: "List companies",
      description: "SUPER_ADMIN only. A plain array ordered by name, with no pagination.",
      tags: ["Companies"],
      security,
      responses: {
        "200": jsonResponse("All companies", z.array(CompanySchema)),
        "401": unauthorized,
        "403": forbidden,
        "429": rateLimited,
      },
    },
  },
  "/api/companies/{id}": {
    get: {
      summary: "Get a company",
      description: "SUPER_ADMIN only. Returns the company without its brands.",
      tags: ["Companies"],
      security,
      requestParams: { path: companyIdParamsSchema },
      responses: {
        "200": jsonResponse("The company", CompanySchema),
        "400": validation(", or the id is not a UUID"),
        "401": unauthorized,
        "403": forbidden,
        "404": notFound,
        "429": rateLimited,
      },
    },
    patch: {
      summary: "Rename a company",
      description: "SUPER_ADMIN only. Only `name` can change.",
      tags: ["Companies"],
      security,
      requestParams: { path: companyIdParamsSchema },
      requestBody: { content: { "application/json": { schema: updateCompanySchema } } },
      responses: {
        "200": jsonResponse("The updated company", CompanySchema),
        "400": validation(", or the id is not a UUID"),
        "401": unauthorized,
        "403": forbidden,
        "404": notFound,
        "409": jsonError("Name already used"),
        "429": rateLimited,
      },
    },
    delete: {
      summary: "Delete a company",
      description:
        "SUPER_ADMIN only. Fails with 409 while the company still has brands: remove the brands first.",
      tags: ["Companies"],
      security,
      requestParams: { path: companyIdParamsSchema },
      responses: {
        "204": { description: "Deleted. No body." },
        "400": validation(", or the id is not a UUID"),
        "401": unauthorized,
        "403": forbidden,
        "404": notFound,
        "409": jsonError("Company still has brands"),
        "429": rateLimited,
      },
    },
  },
};
