import { describe, expect, it } from "vitest";
import { prisma } from "../../src/common/prisma";
import { promoteToSuperAdmin } from "../../scripts/seed-admin";

describe("seed-admin", () => {
  it("promotes an existing user to SUPER_ADMIN, ignoring email case", async () => {
    const user = await prisma.user.create({
      data: { email: "boss@example.com", name: "Boss", passwordHash: "x" },
    });

    await promoteToSuperAdmin("  Boss@Example.com ");

    const updated = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(updated.role).toBe("SUPER_ADMIN");
  });

  it("throws for an unknown email", async () => {
    await expect(promoteToSuperAdmin("nobody@example.com")).rejects.toThrow(/No user/);
  });
});
