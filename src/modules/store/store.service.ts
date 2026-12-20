import { Prisma } from "../../generated/prisma/client";
import { AppError } from "../../common/errors/app-error";
import { prisma } from "../../common/prisma";
import { CreateStoreInput, ListStoresQuery, UpdateStoreInput } from "./store.schema";

const storeSelect = { id: true, brandId: true, name: true, createdAt: true, updatedAt: true };

function prismaCode(err: unknown): string | undefined {
  return err instanceof Prisma.PrismaClientKnownRequestError ? err.code : undefined;
}

export async function createStore(input: CreateStoreInput) {
  try {
    return await prisma.store.create({
      data: { brandId: input.brandId, name: input.name },
      select: storeSelect,
    });
  } catch (err) {
    const code = prismaCode(err);

    if (code === "P2002") {
      throw new AppError(409, "Name already used");
    }

    if (code === "P2003") {
      throw new AppError(404, "Brand not found");
    }

    throw err;
  }
}

export async function listStores(query: ListStoresQuery) {
  return prisma.store.findMany({
    where: { brandId: query.brandId },
    orderBy: { name: "asc" },
    select: storeSelect,
  });
}

export async function getStore(id: string) {
  const store = await prisma.store.findUnique({ where: { id }, select: storeSelect });

  if (!store) {
    throw new AppError(404, "Store not found");
  }

  return store;
}

export async function updateStore(id: string, input: UpdateStoreInput) {
  try {
    return await prisma.store.update({
      where: { id },
      data: { name: input.name },
      select: storeSelect,
    });
  } catch (err) {
    const code = prismaCode(err);

    if (code === "P2002") {
      throw new AppError(409, "Name already used");
    }

    if (code === "P2025") {
      throw new AppError(404, "Store not found");
    }

    throw err;
  }
}

export async function deleteStore(id: string) {
  try {
    await prisma.store.delete({ where: { id } });
  } catch (err) {
    const code = prismaCode(err);

    if (code === "P2003") {
      throw new AppError(409, "Store still has staff assigned");
    }

    if (code === "P2025") {
      throw new AppError(404, "Store not found");
    }

    throw err;
  }
}
