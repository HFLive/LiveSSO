import { after, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { isMailEnabled, sendSecurityNotice } from "@/lib/mail";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/password-length";
import { prisma } from "@/lib/prisma";
import { requirePlatformAdmin } from "@/lib/security/admin";
import { AdminPasswordResetError, resetMemberPassword } from "@/lib/security/admin-password-reset";

const inputSchema = z.strictObject({ newPassword: z.string().min(MIN_PASSWORD_LENGTH).max(MAX_PASSWORD_LENGTH) });

export async function POST(request: Request, context: { params: Promise<{ userId: string }> }) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json({ error: "INVALID_ORIGIN" }, { status: 403 });
  }
  const authorization = await requirePlatformAdmin();
  if ("error" in authorization) {
    return NextResponse.json({ error: authorization.error }, { status: authorization.status });
  }

  const { userId } = await context.params;
  const parsed = inputSchema.safeParse(await request.json().catch(() => null));
  if (!z.uuid().safeParse(userId).success || !parsed.success) {
    return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
  }

  let email: string;
  try {
    email = await resetMemberPassword(prisma, {
      actorUserId: authorization.actor.id,
      actorSessionId: authorization.sessionId,
      userId,
      newPassword: parsed.data.newPassword,
    });
  } catch (error) {
    if (error instanceof AdminPasswordResetError) {
      const status = { FORBIDDEN: 403, USER_NOT_FOUND: 404, CANNOT_RESET_SELF: 409 }[error.code];
      return NextResponse.json({ error: error.code }, { status });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return NextResponse.json({ error: "RETRY_UPDATE" }, { status: 409 });
    }
    return NextResponse.json({ error: "PASSWORD_RESET_FAILED" }, { status: 500 });
  }

  if (isMailEnabled()) {
    after(async () => {
      await sendSecurityNotice(email, "管理员已重置你的 HFLive Auth 密码，你的 HFLive Auth 登录会话已退出。").catch(() => undefined);
    });
  }
  return new NextResponse(null, { status: 204 });
}
