import { config } from "dotenv";
import { resolve } from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { randomUUID, scrypt as scryptCallback } from "node:crypto";
import { promisify } from "node:util";
import { NextRequest } from "next/server";
import { encode } from "next-auth/jwt";
import { requireAdmin } from "../src/lib/auth/guard";
import { GET as feedbackGet } from "../src/app/api/feedback/route";
import { DELETE as feedbackDelete } from "../src/app/api/feedback/[id]/route";
import { GET as reportsGet } from "../src/app/api/reports/[id]/route";
import { PUT as settingsPut } from "../src/app/api/settings/route";
import { authSessionCookieName, authSessionCookieOptions, verifyAdminCredentials } from "../src/auth";
import { checkRateLimit } from "../src/lib/api/rate-limit";

config({ path: resolve(process.cwd(), ".env.local") });
process.env.AUTH_SECRET = "phase8-auth-test-secret-not-for-production-000000000000";
process.env.ADMIN_EMAIL = "admin-test@example.invalid";

const secret = process.env.AUTH_SECRET;
const cookieName = authSessionCookieName;
let passed = 0;
let failed = 0;
function assert(name: string, condition: boolean) {
  if (condition) {
    console.log(`  PASS ${name}`);
    passed += 1;
  } else {
    console.error(`  FAIL ${name}`);
    failed += 1;
  }
}

async function makeCookie(expired = false): Promise<string> {
  const token = await encode({
    token: { sub: "sentimentiq-admin", role: "admin", jti: randomUUID() },
    secret,
    salt: cookieName,
    maxAge: expired ? -60 : 3600,
  });
  return `${cookieName}=${token}`;
}

function request(path: string, method = "GET", headers: Record<string, string> = {}) {
  return new NextRequest(`http://localhost:3000${path}`, { method, headers });
}

async function run() {
  const salt = Buffer.from("phase8-static-test-salt").toString("base64url");
  const password = "Phase8-Test-Only-Passphrase-93!";
  const derived = await promisify(scryptCallback)(password, Buffer.from(salt, "base64url"), 64) as Buffer;
  const passwordHash = `scrypt$${salt}$${derived.toString("base64url")}`;
  process.env.ADMIN_PASSWORD_HASH = passwordHash;

  console.log("Phase 8 authentication and access-control tests");
  assert("configured credentials authenticate", await verifyAdminCredentials("ADMIN-TEST@example.invalid", password, { email: process.env.ADMIN_EMAIL, passwordHash }));
  assert("invalid credentials fail generically", !(await verifyAdminCredentials("admin-test@example.invalid", "wrong-password", { email: process.env.ADMIN_EMAIL, passwordHash })));
  assert("missing credential configuration fails closed", !(await verifyAdminCredentials("admin-test@example.invalid", password, { email: undefined, passwordHash: undefined })));

  assert("unauthenticated workspace request is rejected", (await requireAdmin(request("/dashboard")))?.status === 401);
  assert("expired session is rejected", (await requireAdmin(request("/dashboard", "GET", { cookie: await makeCookie(true) })))?.status === 401);
  assert("malformed session is rejected", (await requireAdmin(request("/dashboard", "GET", { cookie: `${cookieName}=invalid-token` })))?.status === 401);
  const cookie = await makeCookie();
  assert("valid administrator session is accepted", await requireAdmin(request("/dashboard", "GET", { cookie })) === null);
  assert("new sessions use distinct tokens", cookie !== await makeCookie());
  assert("session cookie is HttpOnly, SameSite strict, path scoped", authSessionCookieOptions.httpOnly && authSessionCookieOptions.sameSite === "strict" && authSessionCookieOptions.path === "/");
  assert("session cookie is Secure in production", process.env.NODE_ENV !== "production" || authSessionCookieOptions.secure);

  assert("cross-origin mutations are rejected", (await requireAdmin(request("/api/settings", "PUT", { origin: "https://attacker.invalid", cookie })) )?.status === 403);
  assert("same-origin mutation with admin session is accepted", await requireAdmin(request("/api/settings", "PUT", { origin: "http://localhost:3000", cookie })) === null);

  const feedbackUnauth = await feedbackGet(request("/api/feedback"));
  const reportUnauth = await reportsGet(request("/api/reports/507f1f77bcf86cd799439011"), { params: Promise.resolve({ id: "507f1f77bcf86cd799439011" }) });
  const settingsUnauth = await settingsPut(request("/api/settings", "PUT", { origin: "http://localhost:3000" }));
  const deleteUnauth = await feedbackDelete(request("/api/feedback/507f1f77bcf86cd799439011", "DELETE", { origin: "http://localhost:3000" }), { params: Promise.resolve({ id: "507f1f77bcf86cd799439011" }) });
  assert("unauthenticated feedback API access is rejected", feedbackUnauth.status === 401);
  assert("unauthenticated report access is rejected", reportUnauth.status === 401);
  assert("unauthenticated settings mutation is rejected", settingsUnauth.status === 401);
  assert("unauthenticated delete operation is rejected", deleteUnauth.status === 401);

  let blocked = false;
  for (let index = 0; index < 6; index += 1) {
    blocked = !checkRateLimit(request("/login", "POST", { "x-forwarded-for": "phase8-test-ip" }), "phase8:login", 5, 15 * 60_000).ok;
  }
  assert("login attempt limiter caps repeated attempts", blocked);
  assert("registration route is not present", !existsSync("src/app/api/auth/register/route.ts"));
  assert("workspace layout enforces admin session", /auth\(\)[\s\S]*role\s*!==\s*"admin"[\s\S]*redirect\("\/login"\)/.test(readFileSync("src/app/(workspace)/layout.tsx", "utf8")));
  assert("login page redirects authenticated admins", /session\?\.user\?\.role === "admin"[\s\S]*redirect\("\/dashboard"\)/.test(readFileSync("src/app/login/page.tsx", "utf8")));
  assert("Auth.js sign-out endpoint is registered", existsSync("src/app/api/auth/[...nextauth]/route.ts"));
  assert("authentication errors do not contain signing secret", !(await feedbackUnauth.text()).includes(secret));
  assert("session token is stored only as an HttpOnly cookie", authSessionCookieOptions.httpOnly && !cookie.includes(secret));

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed) process.exitCode = 1;
}

void run().catch((error: unknown) => {
  console.error("Phase 8 authentication test runner failed:", error instanceof Error ? error.name : "UnknownError");
  process.exitCode = 1;
});
