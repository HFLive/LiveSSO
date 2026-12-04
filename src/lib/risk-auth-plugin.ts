import { randomBytes, randomInt } from "node:crypto";
import { runWithAdapter } from "@better-auth/core/context";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { createAuthEndpoint, createAuthMiddleware } from "better-auth/api";
import { parseCookies, setSessionCookie } from "better-auth/cookies";
import type { BetterAuthPlugin } from "better-auth";
import { APIError } from "better-auth/api";
import { after } from "next/server";
import * as z from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { getSecurityHashSecret, getServerEnv } from "@/lib/env";
import { LOGIN_CHALLENGE_COOKIE, loginChallengeCookieName } from "@/lib/login-challenge-status";
import { isMailEnabled, sendSecurityNotice, sendTransactionalMail } from "@/lib/mail";
import { loginCodeEmail } from "@/lib/mail-templates";
import { prisma } from "@/lib/prisma";
import { credentialPassword } from "@/lib/security/credential-password";
import { digestSensitiveValue } from "@/lib/security/digest";
import { consumeLoginChallenge, recordLoginChallengeFailure } from "@/lib/security/domain-store";
import { assessLoginRisk } from "@/lib/security/login-risk";
import { getLoginChallengeStatus, rotateLoginChallengeOtp, LoginChallengeError, loginChallengeIdSchema } from "@/lib/security/login-challenge";

const TRUST_COOKIE = "hflive_trusted_device";
const challengeQuery = z.object({ challenge: loginChallengeIdSchema.optional() });
const LOGIN_AUDIT_MS = 90 * 24 * 60 * 60 * 1_000;
const CHALLENGE_MS = 10 * 60 * 1_000;
export const TRUST_MS = 30 * 24 * 60 * 60 * 1_000;

function randomToken(bytes = 32) {
  return randomBytes(bytes).toString("base64url");
}

function requestContext(request?: Request) {
  const ip = request?.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request?.headers.get("x-real-ip") || "unknown";
  const userAgent = request?.headers.get("user-agent") || "unknown";
  const secret = getSecurityHashSecret();
  return {
    ipDigest: digestSensitiveValue("ip-address", ip, secret),
    userAgentDigest: digestSensitiveValue("user-agent", userAgent, secret),
  };
}

async function audit(input: {
  eventType: string;
  outcome: "SUCCESS" | "FAILURE" | "DENIED";
  subjectUserId?: string;
  request?: Request;
  metadata?: Record<string, string | number | boolean>;
  severity?: "INFO" | "WARNING" | "CRITICAL";
}, database: Prisma.TransactionClient = prisma) {
  const context = requestContext(input.request);
  await database.auditEvent.create({
    data: {
      eventType: input.eventType,
      actorType: input.subjectUserId ? "USER" : "SYSTEM",
      subjectUserId: input.subjectUserId,
      outcome: input.outcome,
      severity: input.severity ?? "INFO",
      ...context,
      metadata: input.metadata,
      expiresAt: new Date(Date.now() + LOGIN_AUDIT_MS),
    },
  });
}

function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: getServerEnv().BETTER_AUTH_URL.startsWith("https://"),
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

function assertRequestOrigin(request?: Request) {
  const origin = request?.headers.get("origin");
  const allowed = new Set([new URL(getServerEnv().BETTER_AUTH_URL).origin, ...getServerEnv().TRUSTED_ORIGINS.split(",").map((value) => value.trim())]);
  if ((origin && !allowed.has(origin)) || (!origin && request?.headers.get("sec-fetch-site") === "cross-site")) throw APIError.from("FORBIDDEN", { code: "INVALID_ORIGIN", message: "Invalid origin" });
}

function safeCallbackURL(candidate?: string) {
  if (!candidate) return undefined;
  try {
    const base = new URL(getServerEnv().BETTER_AUTH_URL);
    const resolved = new URL(candidate, base);
    const allowedOrigins = new Set([base.origin, ...getServerEnv().TRUSTED_ORIGINS.split(",").map((origin) => origin.trim())]);
    return allowedOrigins.has(resolved.origin) ? resolved.href : undefined;
  } catch {
    return undefined;
  }
}

function challengeCookieNames(headers?: Headers) {
  const cookies = parseCookies(headers?.get("cookie") ?? "");
  const prefix = `${LOGIN_CHALLENGE_COOKIE}_`;
  return [...cookies.keys()].filter((name) =>
    name === LOGIN_CHALLENGE_COOKIE ||
    (name.startsWith(prefix) && loginChallengeIdSchema.safeParse(name.slice(prefix.length)).success));
}

function sendLoginNoticeAfterResponse(email: string) {
  const send = () => sendSecurityNotice(email, "检测到新设备或风险环境登录，邮箱验证码验证已通过。").catch(() => undefined);
  try {
    after(send);
  } catch {
    // Direct auth.handler calls have no Next.js lifecycle.
    void send();
  }
}

export function riskAuthPlugin(): BetterAuthPlugin {
  return {
    id: "hflive-risk-auth",
    hooks: { before: [{ matcher: (ctx) => ctx.path === "/sign-out" || ctx.path === "/request-password-reset", handler: createAuthMiddleware(async (ctx) => {
      assertRequestOrigin(ctx.request);
      if (ctx.path === "/request-password-reset") {
        if (!isMailEnabled()) throw APIError.from(503, { code: "MAIL_DISABLED", message: "Account recovery is temporarily unavailable" });
        return;
      }
      const challenges = challengeCookieNames(ctx.headers ?? ctx.request?.headers);
      const digests = challenges.flatMap((name) => {
        const binding = ctx.getCookie(name);
        return binding ? [digestSensitiveValue("login-challenge-binding", binding, getSecurityHashSecret())] : [];
      });
      if (digests.length) {
        await prisma.loginChallenge.updateMany({ where: { bindingDigest: { in: digests }, status: "PENDING" }, data: { status: "CANCELLED", cancelledAt: new Date() } });
      }
    }) }], after: [{ matcher: (ctx) => ctx.path === "/sign-out", handler: createAuthMiddleware(async (ctx) => {
      for (const name of challengeCookieNames(ctx.headers ?? ctx.request?.headers)) {
        ctx.setCookie(name, "", cookieOptions(0));
      }
    }) }] },
    endpoints: {
      hfliveSignIn: createAuthEndpoint(
        "/hflive/sign-in",
        {
          method: "POST",
          body: z.object({
            identifier: z.string().trim().min(1).max(254),
            password: z.string().min(1).max(128),
            callbackURL: z.string().optional(),
          }),
        },
        async (ctx) => {
          assertRequestOrigin(ctx.request);
          const callbackURL = safeCallbackURL(ctx.body.callbackURL);
          const identifier = ctx.body.identifier.toLowerCase();
          const user = await prisma.user.findFirst({
            where: identifier.includes("@") ? { email: identifier } : { username: identifier },
            include: { accounts: { where: { providerId: "credential" }, select: { accountId: true, password: true } } },
          });
          const credential = user && credentialPassword(user.id, user.accounts);
          const valid = credential
            ? await ctx.context.password.verify({ hash: credential, password: ctx.body.password })
            : (await ctx.context.password.hash(ctx.body.password), false);

          if (!user || !valid || user.accountStatus !== "ACTIVE") {
            await audit({
              eventType: "login.password",
              outcome: "FAILURE",
              subjectUserId: user?.id,
              request: ctx.request,
              severity: "WARNING",
              metadata: { reason: user?.accountStatus === "DISABLED" ? "account_disabled" : "invalid_credentials" },
            });
            throw APIError.from("UNAUTHORIZED", { code: "INVALID_CREDENTIALS", message: "Invalid credentials" });
          }

          const now = new Date();
          const requestDigests = requestContext(ctx.request);
          const recentFailures = await prisma.auditEvent.count({
            where: {
              eventType: "login.password",
              subjectUserId: user.id,
              outcome: "FAILURE",
              createdAt: { gt: new Date(now.getTime() - 15 * 60_000) },
            },
          });
          const recentSuccesses = await prisma.auditEvent.count({
            where: {
              eventType: "login.completed",
              subjectUserId: user.id,
              outcome: "SUCCESS",
              createdAt: { gt: new Date(now.getTime() - 10 * 60_000) },
            },
          });
          const trustedToken = ctx.getCookie(TRUST_COOKIE);
          const trusted = trustedToken
            ? await prisma.trustedDevice.findUnique({
                where: { tokenDigest: digestSensitiveValue("trusted-device-token", trustedToken, getSecurityHashSecret()) },
              })
            : null;
          const trustedValid = trusted?.userId === user.id && !trusted.revokedAt && trusted.expiresAt > now;
          const riskReasons = assessLoginRisk({
            trusted: trustedValid,
            recentFailures,
            recentSuccesses,
            ipChanged: Boolean(trusted?.lastIpDigest && trusted.lastIpDigest !== requestDigests.ipDigest),
            userAgentChanged: Boolean(trusted?.userAgentDigest && trusted.userAgentDigest !== requestDigests.userAgentDigest),
          });

          if (riskReasons.length > 0 && isMailEnabled()) {
            const binding = randomToken();
            const otp = String(randomInt(100000, 1000000));
            const challenge = await prisma.loginChallenge.create({
              data: {
                userId: user.id,
                bindingDigest: digestSensitiveValue("login-challenge-binding", binding, getSecurityHashSecret()),
                otpDigest: digestSensitiveValue("login-otp", otp, getSecurityHashSecret()),
                riskReasons,
                riskScore: riskReasons.length * 20,
                ...requestDigests,
                expiresAt: new Date(now.getTime() + CHALLENGE_MS),
              },
            });
            const cookieName = loginChallengeCookieName(challenge.id);
            try {
              await sendTransactionalMail({ to: user.email, ...loginCodeEmail(otp, CHALLENGE_MS / 60_000) });
            } catch {
              await prisma.loginChallenge.updateMany({ where: { id: challenge.id, status: "PENDING" }, data: { status: "CANCELLED", cancelledAt: new Date() } });
              throw APIError.from(502, { code: "MAIL_DELIVERY_FAILED", message: "Verification email could not be sent" });
            }
            await audit({
              eventType: "login.challenge.created",
              outcome: "SUCCESS",
              subjectUserId: user.id,
              request: ctx.request,
              metadata: { challengeId: challenge.id, riskReasons: riskReasons.join(",") },
            });
            ctx.setCookie(cookieName, binding, cookieOptions(CHALLENGE_MS / 1_000));
            return ctx.json({ challengeRequired: true, challengeId: challenge.id, methods: ["email_otp"], url: callbackURL });
          }

          if (trustedValid && trusted) {
            await prisma.trustedDevice.update({
              where: { id: trusted.id },
              data: { lastUsedAt: now, lastIpDigest: requestDigests.ipDigest },
            });
          }
          const session = await ctx.context.internalAdapter.createSession(user.id, false);
          if (!session) throw APIError.from("INTERNAL_SERVER_ERROR", { code: "SESSION_FAILED", message: "Session failed" });
          await setSessionCookie(ctx, { session, user });
          await audit({
            eventType: "login.completed",
            outcome: "SUCCESS",
            subjectUserId: user.id,
            request: ctx.request,
            metadata: { challenged: false, mailDegraded: riskReasons.length > 0 },
          });
          return ctx.json({ authenticated: true, url: callbackURL });
        },
      ),
      hfliveChallengeStatus: createAuthEndpoint(
        "/hflive/challenge/status", { method: "GET", query: challengeQuery }, async (ctx) => {
          ctx.setHeader("cache-control", "private, no-store");
          const challengeId = ctx.query?.challenge;
          const binding = ctx.getCookie(loginChallengeCookieName(challengeId));
          if (!binding) throw APIError.from("UNAUTHORIZED", { code: "INVALID_CHALLENGE", message: "Invalid challenge" });
          try {
            return ctx.json(await getLoginChallengeStatus(prisma, digestSensitiveValue("login-challenge-binding", binding, getSecurityHashSecret()), challengeId));
          } catch (error) {
            if (error instanceof LoginChallengeError) throw APIError.from("UNAUTHORIZED", { code: error.code, message: "Challenge unavailable" });
            throw error;
          }
        },
      ),
      hfliveResendChallenge: createAuthEndpoint(
        "/hflive/challenge/resend", { method: "POST", query: challengeQuery, body: z.object({}) }, async (ctx) => {
          assertRequestOrigin(ctx.request);
          ctx.setHeader("cache-control", "private, no-store");
          const challengeId = ctx.query?.challenge;
          const binding = ctx.getCookie(loginChallengeCookieName(challengeId));
          if (!binding || !isMailEnabled()) throw APIError.from("UNAUTHORIZED", { code: "INVALID_CHALLENGE", message: "Invalid challenge" });
          const bindingDigest = digestSensitiveValue("login-challenge-binding", binding, getSecurityHashSecret());
          const otp = String(randomInt(100000, 1000000));
          const otpDigest = digestSensitiveValue("login-otp", otp, getSecurityHashSecret());
          let challenge;
          try {
            challenge = await rotateLoginChallengeOtp(prisma, { bindingDigest, challengeId, otpDigest });
          } catch (error) {
            if (error instanceof LoginChallengeError) throw APIError.from(error.code === "RESEND_LIMITED" ? 429 : 401, { code: error.code, message: "Challenge unavailable" });
            throw error;
          }
          try {
            const minutes = Math.max(1, Math.ceil((challenge.expiresAt.getTime() - Date.now()) / 60_000));
            await sendTransactionalMail({ to: challenge.email, ...loginCodeEmail(otp, minutes, true) });
          } catch {
            await prisma.loginChallenge.updateMany({ where: { id: challenge.id, otpDigest, status: "PENDING" }, data: { otpDigest: challenge.previousOtpDigest } });
            throw APIError.from(502, { code: "MAIL_DELIVERY_FAILED", message: "Verification email could not be sent" });
          }
          await audit({ eventType: "login.challenge.resent", outcome: "SUCCESS", subjectUserId: challenge.userId, request: ctx.request });
          return ctx.json(await getLoginChallengeStatus(prisma, bindingDigest, challengeId));
        },
      ),
      hfliveVerifyChallenge: createAuthEndpoint(
        "/hflive/challenge/verify",
        {
          method: "POST",
          query: challengeQuery,
          body: z.object({ otp: z.string().regex(/^\d{6}$/), trustDevice: z.boolean().default(false) }),
        },
        async (ctx) => {
          assertRequestOrigin(ctx.request);
          const challengeId = ctx.query?.challenge;
          const cookieName = loginChallengeCookieName(challengeId);
          const binding = ctx.getCookie(cookieName);
          if (!binding) throw APIError.from("UNAUTHORIZED", { code: "INVALID_CHALLENGE", message: "Invalid challenge" });
          const bindingDigest = digestSensitiveValue("login-challenge-binding", binding, getSecurityHashSecret());
          const challenge = await prisma.loginChallenge.findUnique({ where: { bindingDigest, id: challengeId }, include: { user: true } });
          if (!challenge) throw APIError.from("UNAUTHORIZED", { code: "INVALID_CHALLENGE", message: "Invalid challenge" });
          const rememberedUntil = ctx.body.trustDevice ? new Date(Date.now() + TRUST_MS) : undefined;
          const deviceToken = rememberedUntil ? randomToken() : undefined;
          const otpDigest = digestSensitiveValue("login-otp", ctx.body.otp, getSecurityHashSecret());
          const session = await prisma.$transaction(async (transaction) => {
            const consumed = await consumeLoginChallenge(transaction, { id: challenge.id, bindingDigest, otpDigest });
            if (!consumed) return null;

            const adapter = prismaAdapter(transaction, { provider: "postgresql" })(ctx.context.options);
            const createdSession = await runWithAdapter(adapter, () => ctx.context.internalAdapter.createSession(
              challenge.userId,
              false,
              rememberedUntil ? { expiresAt: rememberedUntil } : undefined,
              true,
            ));
            if (!createdSession) throw APIError.from("INTERNAL_SERVER_ERROR", { code: "SESSION_FAILED", message: "Session failed" });

            if (deviceToken && rememberedUntil) {
              const requestDigests = requestContext(ctx.request);
              await transaction.trustedDevice.create({
                data: {
                  userId: challenge.userId,
                  tokenDigest: digestSensitiveValue("trusted-device-token", deviceToken, getSecurityHashSecret()),
                  userAgentDigest: requestDigests.userAgentDigest,
                  firstIpDigest: requestDigests.ipDigest,
                  lastIpDigest: requestDigests.ipDigest,
                  expiresAt: rememberedUntil,
                },
              });
            }
            await audit({
              eventType: "login.completed",
              outcome: "SUCCESS",
              subjectUserId: challenge.userId,
              request: ctx.request,
              metadata: { challenged: true, trustedDevice: ctx.body.trustDevice },
            }, transaction);
            return createdSession;
          });
          if (!session) {
            const failed = await recordLoginChallengeFailure(prisma, { id: challenge.id, bindingDigest });
            const code = challenge.user.accountStatus !== "ACTIVE" ? "INVALID_CHALLENGE"
              : challenge.expiresAt <= new Date() ? "CHALLENGE_EXPIRED"
              : failed?.status === "LOCKED" || challenge.status === "LOCKED" ? "CHALLENGE_LOCKED"
              : failed ? "INVALID_OTP" : "INVALID_CHALLENGE";
            throw APIError.from("UNAUTHORIZED", { code, message: "Challenge verification failed" });
          }

          if (deviceToken) ctx.setCookie(TRUST_COOKIE, deviceToken, cookieOptions(TRUST_MS / 1_000));
          await setSessionCookie(ctx, { session, user: challenge.user }, false, rememberedUntil
            ? { maxAge: TRUST_MS / 1_000 }
            : undefined);
          ctx.setCookie(cookieName, "", cookieOptions(0));
          sendLoginNoticeAfterResponse(challenge.user.email);
          return ctx.json({ authenticated: true });
        },
      ),
    },
    rateLimit: [
      { pathMatcher: (path) => path === "/hflive/sign-in", window: 5 * 60, max: 10 },
      { pathMatcher: (path) => path === "/hflive/challenge/verify", window: 10 * 60, max: 8 },
      { pathMatcher: (path) => path === "/hflive/challenge/resend", window: 60, max: 3 },
      { pathMatcher: (path) => path === "/hflive/challenge/status", window: 60, max: 30 },
    ],
  };
}
