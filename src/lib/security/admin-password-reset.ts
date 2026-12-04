import { hashPassword } from "better-auth/crypto";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";

export class AdminPasswordResetError extends Error {
  constructor(public code: "FORBIDDEN" | "USER_NOT_FOUND" | "CANNOT_RESET_SELF") {
    super(code);
  }
}

export async function resetMemberPassword(database: PrismaClient, input: {
  actorUserId: string;
  actorSessionId: string;
  userId: string;
  newPassword: string;
}) {
  if (input.actorUserId === input.userId) throw new AdminPasswordResetError("CANNOT_RESET_SELF");
  const password = await hashPassword(input.newPassword);

  return database.$transaction(async (tx) => {
    const now = new Date();
    const actorSession = await tx.session.findFirst({
      where: {
        id: input.actorSessionId,
        userId: input.actorUserId,
        expiresAt: { gt: now },
        user: { platformRole: "ADMIN", accountStatus: "ACTIVE" },
      },
      select: { id: true },
    });
    if (!actorSession) throw new AdminPasswordResetError("FORBIDDEN");

    const user = await tx.user.findUnique({ where: { id: input.userId }, select: { email: true } });
    if (!user) throw new AdminPasswordResetError("USER_NOT_FOUND");

    const credentials = await tx.account.updateMany({
      where: { userId: input.userId, providerId: "credential" },
      data: { password },
    });
    if (credentials.count === 0) {
      await tx.account.create({
        data: { userId: input.userId, providerId: "credential", accountId: input.userId, password },
      });
    }

    await tx.session.deleteMany({ where: { userId: input.userId } });
    await tx.trustedDevice.updateMany({
      where: { userId: input.userId, revokedAt: null },
      data: { revokedAt: now },
    });
    const cancelled = { status: "CANCELLED", cancelledAt: now } as const;
    const pending = { userId: input.userId, status: "PENDING" } as const;
    await tx.loginChallenge.updateMany({ where: pending, data: cancelled });
    await tx.emailChangeRequest.updateMany({ where: pending, data: cancelled });
    await tx.verification.deleteMany({
      where: { value: input.userId, identifier: { startsWith: "reset-password:" } },
    });

    await tx.auditEvent.create({
      data: {
        eventType: "user.password.reset",
        actorType: "USER",
        actorUserId: input.actorUserId,
        subjectUserId: input.userId,
        outcome: "SUCCESS",
        severity: "CRITICAL",
        expiresAt: new Date(now.getTime() + 400 * 24 * 60 * 60 * 1000),
      },
    });
    return user.email;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
