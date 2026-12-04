import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { sendSecurityNotice } from "@/lib/mail";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/password-length";
import { prisma } from "@/lib/prisma";
import { consumeInvitation } from "@/lib/security/domain-store";
import { parseInvitationToken } from "@/lib/security/invitation-token";

const inputSchema = z.object({
  token: z.string().min(20).max(200),
  username: z.string().min(3).max(32).regex(/^[a-zA-Z0-9_]+$/).optional(),
  name: z.string().trim().min(1).max(80),
  password: z.string().min(MIN_PASSWORD_LENGTH).max(MAX_PASSWORD_LENGTH),
});

export async function POST(request: Request) {
  const parsed = inputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVITATION_INVALID" }, { status: 400 });
  const invitationToken = parseInvitationToken(parsed.data.token);
  if (!invitationToken) return NextResponse.json({ error: "INVITATION_INVALID" }, { status: 400 });
  const { id, tokenDigest } = invitationToken;
  const password = await hashPassword(parsed.data.password);

  try {
    const user = await prisma.$transaction(async (transaction) => {
      const invitation = await transaction.invitation.findFirst({
        where: { id, tokenDigest, status: "PENDING", expiresAt: { gt: new Date() } },
      });
      if (!invitation) throw new Error("INVALID_INVITATION");
      const displayUsername = invitation.username ?? parsed.data.username;
      if (!displayUsername) throw new Error("INVALID_INVITATION");
      const reserved = await transaction.invitation.findFirst({
        where: { id: { not: id }, status: "PENDING", expiresAt: { gt: new Date() }, username: { equals: displayUsername, mode: "insensitive" } },
        select: { id: true },
      });
      if (reserved) throw new Error("INVALID_INVITATION");
      const userId = randomUUID();
      const created = await transaction.user.create({
        data: {
          id: userId,
          email: invitation.normalizedEmail,
          emailVerified: true,
          username: displayUsername.toLowerCase(),
          displayUsername,
          name: parsed.data.name,
          identityLabel: invitation.identityLabel,
          realName: invitation.realName,
          platformRole: "USER",
          accounts: {
            create: { providerId: "credential", accountId: userId, password },
          },
        },
      });
      if (!(await consumeInvitation(transaction, { id, tokenDigest, acceptedById: created.id }))) {
        throw new Error("INVALID_INVITATION");
      }
      await transaction.auditEvent.create({
        data: {
          eventType: "invitation.accepted",
          actorType: "USER",
          actorUserId: created.id,
          subjectUserId: created.id,
          outcome: "SUCCESS",
          metadata: { invitationId: id },
          expiresAt: new Date(Date.now() + 400 * 24 * 60 * 60 * 1_000),
        },
      });
      return created;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    await sendSecurityNotice(user.email, "你的 HFLive Auth 账号已通过邀请创建。" ).catch(() => undefined);
    return NextResponse.json({ status: true });
  } catch {
    return NextResponse.json({ error: "INVITATION_INVALID" }, { status: 400 });
  }
}
