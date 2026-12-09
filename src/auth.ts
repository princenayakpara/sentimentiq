import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { checkRateLimit } from "@/lib/api/rate-limit";
import { verifyPassword } from "@/lib/auth/password";
import { connectToDatabase } from "@/lib/db/mongoose";
import { UserModel } from "@/lib/models/user";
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
        const secret = process.env.AUTH_SECRET?.trim() ?? "";
        if (!attempts.ok || secret.length < 32) return null;

        const parsed = credentialsSchema.safeParse(rawCredentials);
        if (!parsed.success) return null;
        const { email, password } = parsed.data;

        // 1. Check single-admin environment credentials
        if (isAuthConfigurationValid() && (await verifyAdminCredentials(email, password))) {
          return {
            id: "sentimentiq-admin",
            name: "Administrator",
            email: process.env.ADMIN_EMAIL!.trim().toLowerCase(),
            role: "admin",
          };
        }

        // 2. Check registered MongoDB user accounts
        try {
          await connectToDatabase();
          const user = await UserModel.findOne({ email: email.toLowerCase() }).lean();
          if (!user || !(await verifyPassword(password, user.passwordHash))) {
            return null;
          }
          return {
            id: user._id.toString(),
            name: user.name,
            email: user.email,
            role: user.role === "admin" ? "admin" : "user",
          };
        } catch {
          return null;
        }
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user?.role === "admin" || user?.role === "user") {
        token.role = user.role;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user && (token.role === "admin" || token.role === "user")) {
        session.user.role = token.role;
      }
      return session;
    },
  },
  secret: process.env.AUTH_SECRET,
  trustHost:
    process.env.AUTH_TRUST_HOST === "true" ||
    process.env.VERCEL === "1" ||
    process.env.NODE_ENV !== "production",
});
