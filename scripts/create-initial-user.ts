import "dotenv/config";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import * as z from "zod";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "../src/lib/password-length";
import { prisma } from "../src/lib/prisma";
import { createInitialAdmin } from "../src/lib/security/bootstrap-admin";

const email = process.env.BOOTSTRAP_EMAIL?.trim().toLowerCase();
const username = process.env.BOOTSTRAP_USERNAME?.trim().toLowerCase();
const name = process.env.BOOTSTRAP_NAME?.trim();
const password = process.env.BOOTSTRAP_PASSWORD;

if (!email || !username || !name || !password) {
  throw new Error(
    "Set BOOTSTRAP_EMAIL, BOOTSTRAP_USERNAME, BOOTSTRAP_NAME and BOOTSTRAP_PASSWORD before running this command.",
  );
}

if (!z.email().max(254).safeParse(email).success) {
  throw new Error("BOOTSTRAP_EMAIL must be a valid email address.");
}

if (!/^[a-z0-9_]{3,32}$/.test(username)) {
  throw new Error("BOOTSTRAP_USERNAME must be 3-32 characters using lowercase letters, numbers or underscores.");
}

if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
  throw new Error(`BOOTSTRAP_PASSWORD must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`);
}

const userId = randomUUID();
const passwordHash = await hashPassword(password);

await createInitialAdmin(prisma, { id: userId, name, email, username, passwordHash });

console.info("Created the initial HFLive Auth administrator.");
await prisma.$disconnect();
