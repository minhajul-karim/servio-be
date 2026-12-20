import { Prisma } from "../../generated/prisma/client";
import { AppError } from "../../common/errors/app-error";
import { prisma } from "../../common/prisma";
import { CreateBrandInput, ListBrandsQuery, UpdateBrandInput } from "./brand.schema";

const brandSelect = { id: true, companyId: true, name: true, createdAt: true, updatedAt: true };

function prismaCode(err: unknown): string | undefined {
  return err instanceof Prisma.PrismaClientKnownRequestError ? err.code : undefined;
}

export async function createBrand(input: CreateBrandInput) {
  try {
    return await prisma.brand.create({
      data: { companyId: input.companyId, name: input.name },
      select: brandSelect,
    });
  } catch (err) {
    const code = prismaCode(err);

    if (code === "P2002") {
      throw new AppError(409, "Name already used");
    }

    if (code === "P2003") {
      throw new AppError(404, "Company not found");
    }

    throw err;
  }
}

export async function listBrands(query: ListBrandsQuery) {
  return prisma.brand.findMany({
    where: { companyId: query.companyId },
    orderBy: { name: "asc" },
    select: brandSelect,
  });
}

export async function getBrand(id: string) {
  const brand = await prisma.brand.findUnique({ where: { id }, select: brandSelect });

  if (!brand) {
    throw new AppError(404, "Brand not found");
  }

  return brand;
}

export async function updateBrand(id: string, input: UpdateBrandInput) {
  try {
    return await prisma.brand.update({
      where: { id },
      data: { name: input.name },
      select: brandSelect,
    });
  } catch (err) {
    const code = prismaCode(err);

    if (code === "P2002") {
      throw new AppError(409, "Name already used");
    }

    if (code === "P2025") {
      throw new AppError(404, "Brand not found");
    }

    throw err;
  }
}

export async function deleteBrand(id: string) {
  try {
    await prisma.brand.delete({ where: { id } });
  } catch (err) {
    const code = prismaCode(err);

    if (code === "P2003") {
      throw new AppError(409, "Brand still has stores");
    }

    if (code === "P2025") {
      throw new AppError(404, "Brand not found");
    }

    throw err;
  }
}
