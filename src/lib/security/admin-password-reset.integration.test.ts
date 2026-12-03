import { randomBytes, randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { resetMemberPassword } from "./admin-password-reset";

const suite = process.env.RUN_ADMIN_PASSWORD_RESET_TESTS === "true" ? describe : describe.skip;
suite("administrator password reset with PostgreSQL", () => {
  let db: (typeof import("../prisma"))["prisma"];
  let auth: (typeof import("../auth"))["auth"];
  let adminId: string;
  let adminSessionId: string;
  let memberId: string;
  const suffix = randomUUID().slice(0, 8);
  const testIp = `2001:db8:${suffix.slice(0, 4)}:${suffix.slice(4)}::1`;
  const username = `reset_${suffix}`;
  const memberEmail = `${username}@example.invalid`;
  const previousPassword = randomBytes(24).toString("base64url");
  const newPassword = randomBytes(24).toString("base64url");
  const recoveryToken = randomUUID();
  const expiresAt = new Date(Date.now() + 60_000);

  function login(identifier: string, password: string) {
    return auth.handler(new Request("http://localhost:3000/api/auth/hflive/sign-in", {
      method: "POST",
      headers: { origin: "http://localhost:3000", "content-type": "application/json", "x-forwarded-for": testIp },
      body: JSON.stringify({ identifier, password }),
    }));
  }

  beforeAll(async () => {
    await import("dotenv/config");
    ({ prisma: db } = await import("../prisma"));
    ({ auth } = await import("../auth"));
    const admin = await db.user.create({
      data: { name: "Reset QA admin", email: `admin-${memberEmail}`, platformRole: "ADMIN" },
    });
    adminId = admin.id;
    adminSessionId = (await db.session.create({
      data: { userId: adminId, token: randomUUID(), expiresAt },
    })).id;
    memberId = (await db.user.create({
      data: {
        name: "Reset QA member",
        email: memberEmail,
        username,
        emailVerified: true,
        accounts: { create: { providerId: "credential", accountId: memberEmail, password: await hashPassword(previousPassword) } },
      },
    })).id;
  });

  afterAll(async () => {
    if (!db) return;
    const userIds = [adminId, memberId].filter(Boolean);
    await db.verification.deleteMany({ where: { value: { in: userIds } } });
    // Audit retention also applies to disposable test records.
    await db.user.deleteMany({ where: { id: { in: userIds } } });
    await db.$disconnect();
  });

  it("rejects self resets, missing or unrelated administrator sessions and missing members", async () => {
    const reset = (overrides: Partial<Parameters<typeof resetMemberPassword>[1]>) => resetMemberPassword(db, {
      actorUserId: adminId, actorSessionId: adminSessionId, userId: memberId, newPassword, ...overrides,
    });
    await expect(reset({ userId: adminId })).rejects.toMatchObject({ code: "CANNOT_RESET_SELF" });
    await expect(reset({ actorSessionId: randomUUID() })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(reset({ actorUserId: memberId, userId: adminId })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(reset({ userId: randomUUID() })).rejects.toMatchObject({ code: "USER_NOT_FOUND" });
    expect((await login(username, previousPassword)).status).toBe(200);
  });

  it("replaces the credential, invalidates old recovery paths and records a single audit", async () => {
    const existing = await login(username, previousPassword);
    expect(existing.status).toBe(200);
    const cookie = existing.headers.getSetCookie().map((value) => value.split(";", 1)[0]).join("; ");
    const getSession = () => auth.api.getSession({ headers: new Headers({ cookie }) });
    expect(Boolean(await getSession())).toBe(true);

    const device = await db.trustedDevice.create({ data: { userId: memberId, tokenDigest: randomUUID(), expiresAt } });
    const challenge = await db.loginChallenge.create({
      data: { userId: memberId, bindingDigest: randomUUID(), otpDigest: randomUUID(), riskReasons: [], riskScore: 0, expiresAt },
    });
    const emailChange = await db.emailChangeRequest.create({
      data: { userId: memberId, newEmail: `pending-${memberEmail}`, otpDigest: randomUUID(), expiresAt },
    });
    await db.verification.create({
      data: { identifier: `reset-password:${recoveryToken}`, value: memberId, expiresAt },
    });

    await resetMemberPassword(db, { actorUserId: adminId, actorSessionId: adminSessionId, userId: memberId, newPassword });

    expect(await getSession()).toBeNull();
    expect(await db.session.count({ where: { userId: memberId } })).toBe(0);
    expect(await db.session.count({ where: { id: adminSessionId } })).toBe(1);
    expect((await db.trustedDevice.findUniqueOrThrow({ where: { id: device.id } })).revokedAt).toBeInstanceOf(Date);
    expect((await db.loginChallenge.findUniqueOrThrow({ where: { id: challenge.id } })).status).toBe("CANCELLED");
    expect((await db.emailChangeRequest.findUniqueOrThrow({ where: { id: emailChange.id } })).status).toBe("CANCELLED");
    const recovery = await auth.handler(new Request("http://localhost:3000/api/auth/reset-password", {
      method: "POST",
      headers: { origin: "http://localhost:3000", "content-type": "application/json", "x-forwarded-for": testIp },
      body: JSON.stringify({ token: recoveryToken, newPassword: previousPassword }),
    }));
    expect(recovery.status).toBe(400);
    expect((await login(username, previousPassword)).status).toBe(401);
    expect((await login(username, newPassword)).status).toBe(200);
    expect((await login(memberEmail, newPassword)).status).toBe(200);
    const audit = await db.auditEvent.findMany({
      where: { eventType: "user.password.reset", subjectUserId: memberId },
      select: { actorUserId: true, severity: true, outcome: true, metadata: true },
    });
    expect(audit).toEqual([{ actorUserId: adminId, severity: "CRITICAL", outcome: "SUCCESS", metadata: null }]);
  });
});
