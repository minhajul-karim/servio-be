import { z } from "zod";

const nameField = z.string().trim().min(1).max(100).meta({
  description: "Brand name. Trimmed by the server. 1 to 100 characters. Unique within its company.",
  example: "Acme Burgers",
});

export const createBrandSchema = z.object({
  companyId: z.uuid().meta({
    description: "The company this brand belongs to. Cannot be changed later.",
    example: "0b6f1c2e-6a3d-4f0e-9c1a-3d5e7f9a1b2c",
  }),
  name: nameField,
});

export const updateBrandSchema = z.object({ name: nameField });

export const listBrandsQuerySchema = z.object({
  companyId: z.uuid().optional().meta({
    description: "Only return brands of this company.",
    example: "0b6f1c2e-6a3d-4f0e-9c1a-3d5e7f9a1b2c",
  }),
});

export const brandIdParamsSchema = z.object({
  id: z.uuid().meta({ example: "5d2a8c4e-1b7f-4a63-8e90-2c4d6f8a0b1c" }),
});

export type CreateBrandInput = z.infer<typeof createBrandSchema>;
export type UpdateBrandInput = z.infer<typeof updateBrandSchema>;
export type ListBrandsQuery = z.infer<typeof listBrandsQuerySchema>;
