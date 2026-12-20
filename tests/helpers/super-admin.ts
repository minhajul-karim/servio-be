import { prisma } from "../../src/common/prisma";
import { createVerifiedUser, loginWithOtp } from "./auth";

export async function userToken(role: "SUPER_ADMIN" | "CUSTOMER" = "CUSTOMER"): Promise<string> {
  const user = await createVerifiedUser();

  if (role !== "CUSTOMER") {
    await prisma.user.update({ where: { id: user.id }, data: { role } });
  }

  const { accessToken } = await loginWithOtp(user.email, user.password);

  return accessToken;
}

export function superAdminToken(): Promise<string> {
  return userToken("SUPER_ADMIN");
}
