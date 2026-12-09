import { config } from "dotenv";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";

const envLocalPath = resolve(process.cwd(), ".env.local");
if (existsSync(envLocalPath)) {
  config({ path: envLocalPath });
}

interface EnvCheck {
  name: string;
  required: boolean;
  status: "configured" | "missing" | "invalid" | "placeholder";
  detail: string;
}

function checkEnv(): EnvCheck[] {
  const results: EnvCheck[] = [];

  const mongoUri = process.env.MONGODB_URI?.trim() ?? "";
  if (!mongoUri) {
    results.push({ name: "MONGODB_URI", required: true, status: "missing", detail: "Not set" });
  } else if (/replace|placeholder|<username>|<password>/i.test(mongoUri)) {
    results.push({ name: "MONGODB_URI", required: true, status: "placeholder", detail: "Contains placeholder text" });
  } else if (!/^mongodb(\+srv)?:\/\/.+/.test(mongoUri)) {
    results.push({ name: "MONGODB_URI", required: true, status: "invalid", detail: "Must start with mongodb:// or mongodb+srv://" });
  } else {
    results.push({ name: "MONGODB_URI", required: true, status: "configured", detail: "Valid MongoDB URI format" });
  }

  const authSecret = process.env.AUTH_SECRET?.trim() ?? "";
  if (!authSecret) {
    results.push({ name: "AUTH_SECRET", required: true, status: "missing", detail: "Not set" });
  } else if (/replace|placeholder|your_/i.test(authSecret)) {
    results.push({ name: "AUTH_SECRET", required: true, status: "placeholder", detail: "Contains placeholder text" });
  } else if (authSecret.length < 32) {
    results.push({ name: "AUTH_SECRET", required: true, status: "invalid", detail: "Must be at least 32 characters" });
  } else {
    results.push({ name: "AUTH_SECRET", required: true, status: "configured", detail: "Valid (>= 32 chars)" });
  }

  const adminEmail = process.env.ADMIN_EMAIL?.trim() ?? "";
  if (!adminEmail) {
    results.push({ name: "ADMIN_EMAIL", required: true, status: "missing", detail: "Not set" });
  } else if (!z.email().safeParse(adminEmail).success) {
    results.push({ name: "ADMIN_EMAIL", required: true, status: "invalid", detail: "Must be a valid email address" });
  } else {
    results.push({ name: "ADMIN_EMAIL", required: true, status: "configured", detail: "Valid email format" });
  }

  const adminHash = process.env.ADMIN_PASSWORD_HASH?.trim() ?? "";
  const [alg, salt, hash] = adminHash.split("$");
  if (!adminHash) {
    results.push({ name: "ADMIN_PASSWORD_HASH", required: true, status: "missing", detail: "Not set" });
  } else if (/replace|placeholder/i.test(adminHash)) {
    results.push({ name: "ADMIN_PASSWORD_HASH", required: true, status: "placeholder", detail: "Contains placeholder text" });
  } else if (
    alg !== "scrypt" ||
    !salt ||
    Buffer.from(salt, "base64url").length < 16 ||
    !hash ||
    Buffer.from(hash, "base64url").length !== 64
  ) {
    results.push({ name: "ADMIN_PASSWORD_HASH", required: true, status: "invalid", detail: "Must be scrypt$<salt>$<hash> from npm run auth:hash-password" });
  } else {
    results.push({ name: "ADMIN_PASSWORD_HASH", required: true, status: "configured", detail: "Valid scrypt hash format" });
  }

  const openAiKey = process.env.OPENAI_API_KEY?.trim() ?? "";
  if (!openAiKey) {
    results.push({ name: "OPENAI_API_KEY", required: false, status: "missing", detail: "Not set (Demo Mode active)" });
  } else if (/your_openai_api_key|placeholder|replace/i.test(openAiKey)) {
    results.push({ name: "OPENAI_API_KEY", required: false, status: "placeholder", detail: "Placeholder value (Demo Mode active)" });
  } else {
    results.push({ name: "OPENAI_API_KEY", required: false, status: "configured", detail: "Configured (Live AI enabled)" });
  }

  const openAiModel = process.env.OPENAI_MODEL?.trim() ?? "";
  results.push({
    name: "OPENAI_MODEL",
    required: false,
    status: openAiModel ? "configured" : "missing",
    detail: openAiModel ? "Configured" : "Not set (defaults to gpt-4o-mini)",
  });

  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() ?? "";
  if (!appUrl) {
    results.push({ name: "NEXT_PUBLIC_APP_URL", required: false, status: "missing", detail: "Not set" });
  } else if (!/^https?:\/\/.+/.test(appUrl)) {
    results.push({ name: "NEXT_PUBLIC_APP_URL", required: false, status: "invalid", detail: "Must start with http:// or https://" });
  } else {
    results.push({ name: "NEXT_PUBLIC_APP_URL", required: false, status: "configured", detail: "Valid URL format" });
  }

  const trustHost = process.env.AUTH_TRUST_HOST?.trim() ?? "";
  results.push({
    name: "AUTH_TRUST_HOST",
    required: false,
    status: trustHost ? "configured" : "missing",
    detail: trustHost ? "Explicitly set" : "Not set (defaults to false in production unless VERCEL=1)",
  });

  return results;
}

const checks = checkEnv();
console.log("SentimentIQ Environment Validation (values hidden):");
let hasRequiredError = false;
for (const item of checks) {
  const badge =
    item.status === "configured"
      ? "OK"
      : item.required
        ? "MISSING/INVALID"
        : "OPTIONAL";
  if (item.required && item.status !== "configured") {
    hasRequiredError = true;
  }
  console.log(`  [${badge}] ${item.name} (${item.required ? "required" : "optional"}): ${item.detail}`);
}

process.exit(hasRequiredError ? 1 : 0);
