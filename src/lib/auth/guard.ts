import { getToken } from "next-auth/jwt";
import { NextResponse } from "next/server";
import { jsonError } from "@/lib/api/errors";

const SESSION_COOKIE =
  process.env.NODE_ENV === "production"
    ? "__Secure-sentimentiq.session-token"
    : "sentimentiq.session-token";

export async function requireAdmin(request: Request): Promise<NextResponse | null> {
  const unsafe = !["GET", "HEAD", "OPTIONS"].includes(request.method.toUpperCase());
  if (unsafe) {
    const origin = request.headers.get("origin");
    const site = request.headers.get("sec-fetch-site");
    let originMismatch = false;
    try {
      originMismatch = Boolean(origin && new URL(origin).origin !== new URL(request.url).origin);
    } catch {
      originMismatch = true;
    }
    if (originMismatch || site === "cross-site" || (!origin && site !== "same-origin" && site !== "same-site")) {
      return jsonError("The request origin could not be verified.", 403, "CSRF_REJECTED");
    }
  }

  const secret = process.env.AUTH_SECRET?.trim() ?? "";
  if (secret.length < 32 || /replace|placeholder|your_/i.test(secret)) {
    return jsonError("Authentication is not configured.", 503, "AUTH_NOT_CONFIGURED");
  }

  try {
    const token = await getToken({
      req: request,
      secret,
      cookieName: SESSION_COOKIE,
      secureCookie: process.env.NODE_ENV === "production",
    });
    if (token?.role === "admin" || token?.role === "user") return null;
  } catch {
    // Malformed or expired tokens are treated as unauthenticated.
  }
  return jsonError("Authentication is required.", 401, "UNAUTHORIZED");
}
