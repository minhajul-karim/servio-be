import { z } from "zod";

const nameField = z.string().trim().min(1).max(100).meta({
  description: "Company name. Trimmed by the server. 1 to 100 characters. Unique.",
  example: "Acme Foods",
});

export const createCompanySchema = z.object({ name: nameField });

export const updateCompanySchema = z.object({ name: nameField });

export const companyIdParamsSchema = z.object({
  id: z.uuid().meta({ example: "0b6f1c2e-6a3d-4f0e-9c1a-3d5e7f9a1b2c" }),
});

export type CreateCompanyInput = z.infer<typeof createCompanySchema>;
export type UpdateCompanyInput = z.infer<typeof updateCompanySchema>;
