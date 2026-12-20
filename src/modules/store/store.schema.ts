import { z } from "zod";

const nameField = z.string().trim().min(1).max(100).meta({
  description: "Store name. Trimmed by the server. 1 to 100 characters. Unique within its brand.",
  example: "Downtown",
});

export const createStoreSchema = z.object({
  brandId: z.uuid().meta({
    description: "The brand this store belongs to. Cannot be changed later.",
    example: "0b6f1c2e-6a3d-4f0e-9c1a-3d5e7f9a1b2c",
  }),
  name: nameField,
});

export const updateStoreSchema = z.object({ name: nameField });

export const listStoresQuerySchema = z.object({
  brandId: z.uuid().optional().meta({
    description: "Only return stores of this brand.",
    example: "0b6f1c2e-6a3d-4f0e-9c1a-3d5e7f9a1b2c",
  }),
});

export const storeIdParamsSchema = z.object({
  id: z.uuid().meta({ example: "5d2a8c4e-1b7f-4a63-8e90-2c4d6f8a0b1c" }),
});

export type CreateStoreInput = z.infer<typeof createStoreSchema>;
export type UpdateStoreInput = z.infer<typeof updateStoreSchema>;
export type ListStoresQuery = z.infer<typeof listStoresQuerySchema>;
