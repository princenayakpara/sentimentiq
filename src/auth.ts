import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { z } from "zod";
import { checkRateLimit } from "@/lib/api/rate-limit";

const scrypt = promisify(scryptCallback);
const credentialsSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(1024),
});

export const authSessionCookieName =
  process.env.NODE_ENV === "production"
    ? "__Secure-sentimentiq.session-token"
    : "sentimentiq.session-token";
export const authSessionCookieOptions = {
  httpOnly: true,
  sameSite: "strict" as const,
  path: "/",
  secure: process.env.NODE_ENV === "production",
};

export function isAuthConfigurationValid(): boolean {
  const secret = process.env.AUTH_SECRET?.trim() ?? "";
  const email = process.env.ADMIN_EMAIL?.trim();
  const encodedPassword = process.env.ADMIN_PASSWORD_HASH?.trim() ?? "";
  const [algorithm, salt, hash] = encodedPassword.split("$");
  return (
    secret.length >= 32 && !/replace|placeholder|your_/i.test(secret) &&
    z.email().safeParse(email).success &&
    algorithm === "scrypt" &&
    Boolean(salt && Buffer.from(salt, "base64url").length >= 16) &&
    Boolean(hash && Buffer.from(hash, "base64url").length === 64)
  );
}

async function verifyPassword(password: string, encoded: string): Promise<boolean> {
  const [algorithm, salt, expected] = encoded.split("$");
  if (algorithm !== "scrypt" || !salt || !expected) return false;
  try {
    const expectedBytes = Buffer.from(expected, "base64url");
    if (expectedBytes.length !== 64) return false;
    const actual = (await scrypt(password, Buffer.from(salt, "base64url"), 64)) as Buffer;
    return timingSafeEqual(actual, expectedBytes);
  } catch {
    return false;
  }
}

export async function verifyAdminCredentials(
  email: string,
  password: string,
  config = {
    email: process.env.ADMIN_EMAIL,
    passwordHash: process.env.ADMIN_PASSWORD_HASH,
  },
): Promise<boolean> {
  const expectedEmail = config.email?.trim().toLowerCase();
  const validConfig = z.email().safeParse(expectedEmail).success && Boolean(config.passwordHash?.trim());
  if (!validConfig) return false;
  const passwordValid = await verifyPassword(password, config.passwordHash!.trim());
  return email.trim().toLowerCase() === expectedEmail && passwordValid;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  pages: { signIn: "/login" },
  session: { strategy: "jwt", maxAge: 7 * 24 * 60 * 60 },
  cookies: {
    sessionToken: {
      name: authSessionCookieName,
      options: authSessionCookieOptions,
    },
  },
  providers: [
    Credentials({
      credentials: { email: {}, password: { type: "password" } },
      async authorize(rawCredentials, request) {
        const attempts = checkRateLimit(request, "auth:login", 5, 15 * 60_000);
        if (!attempts.ok || !isAuthConfigurationValid()) return null;
        const parsed = credentialsSchema.safeParse(rawCredentials);
        if (!parsed.success) return null;
        const { email, password } = parsed.data;
        if (!(await verifyAdminCredentials(email, password))) return null;
        return {
          id: "sentimentiq-admin",
          name: "Administrator",
          email: process.env.ADMIN_EMAIL!.trim().toLowerCase(),
          role: "admin",
        };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user?.role === "admin") token.role = "admin";
      return token;
    },
    session({ session, token }) {
      if (session.user && token.role === "admin") session.user.role = "admin";
      return session;
    },
  },
  secret: process.env.AUTH_SECRET,
  trustHost:
    process.env.AUTH_TRUST_HOST === "true" ||
    process.env.VERCEL === "1" ||
    process.env.NODE_ENV !== "production",
});
