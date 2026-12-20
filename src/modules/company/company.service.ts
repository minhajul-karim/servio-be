import { Prisma } from "../../generated/prisma/client";
import { AppError } from "../../common/errors/app-error";
import { prisma } from "../../common/prisma";
import { CreateCompanyInput, UpdateCompanyInput } from "./company.schema";

const companySelect = { id: true, name: true, createdAt: true, updatedAt: true };

function prismaCode(err: unknown): string | undefined {
  return err instanceof Prisma.PrismaClientKnownRequestError ? err.code : undefined;
}

export async function createCompany(input: CreateCompanyInput) {
  try {
    return await prisma.company.create({ data: { name: input.name }, select: companySelect });
  } catch (err) {
    if (prismaCode(err) === "P2002") {
      throw new AppError(409, "Name already used");
    }

    throw err;
  }
}

export async function listCompanies() {
  return prisma.company.findMany({ orderBy: { name: "asc" }, select: companySelect });
}

export async function getCompany(id: string) {
  const company = await prisma.company.findUnique({ where: { id }, select: companySelect });

  if (!company) {
    throw new AppError(404, "Company not found");
  }

  return company;
}

export async function updateCompany(id: string, input: UpdateCompanyInput) {
  try {
    return await prisma.company.update({
      where: { id },
      data: { name: input.name },
      select: companySelect,
    });
  } catch (err) {
    const code = prismaCode(err);

    if (code === "P2002") {
      throw new AppError(409, "Name already used");
    }

    if (code === "P2025") {
      throw new AppError(404, "Company not found");
    }

    throw err;
  }
}

export async function deleteCompany(id: string) {
  try {
    await prisma.company.delete({ where: { id } });
  } catch (err) {
    const code = prismaCode(err);

    if (code === "P2003") {
      throw new AppError(409, "Company still has brands");
    }

    if (code === "P2025") {
      throw new AppError(404, "Company not found");
    }

    throw err;
  }
}
