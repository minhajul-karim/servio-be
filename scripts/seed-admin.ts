import { prisma } from "../src/common/prisma";

export async function promoteToSuperAdmin(email: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email: normalized } });

  if (!user) {
    throw new Error(`No user with email ${normalized}`);
  }

  await prisma.user.update({ where: { id: user.id }, data: { role: "SUPER_ADMIN" } });
}

async function main(): Promise<void> {
  const email = process.argv[2];

  if (!email) {
    console.error("Usage: pnpm seed:admin <email>");
    process.exitCode = 1;
    return;
  }

  try {
    await promoteToSuperAdmin(email);
    console.log(`${email.trim().toLowerCase()} is now SUPER_ADMIN`);
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  void main();
}
