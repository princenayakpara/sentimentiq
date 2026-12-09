import OpenAI from "openai";
import type {
  AIErrorCode,
  AIProviderErrorSummary,
  AIProviderStatus,
} from "@/types";

const PLACEHOLDER_KEYS = new Set([
  "your_openai_api_key_here",
  "your-openai-api-key-here",
  "your_api_key_here",
  "replace_me",
  "changeme",
]);

export type AIOperation = "analyze" | "summary" | "insights";

export class AIProviderError extends Error {
  readonly code: AIErrorCode;
  readonly httpStatus: number;
  readonly retryable: boolean;
  readonly operation: AIOperation;
  readonly retryAfterMs?: number;

  constructor(options: {
    message: string;
    code: AIErrorCode;
    httpStatus: number;
    retryable: boolean;
    operation?: AIOperation;
    retryAfterMs?: number;
  }) {
    super(redactAISecrets(options.message));
    this.name = "AIProviderError";
    this.code = options.code;
    this.httpStatus = options.httpStatus;
    this.retryable = options.retryable;
    this.operation = options.operation ?? "analyze";
    this.retryAfterMs = options.retryAfterMs;
  }
}

export function redactAISecrets(value: string): string {
  return value
    .replace(/\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{8,}\b/g, "[REDACTED_KEY]")
    .replace(/Bearer\s+[A-Za-z0-9._~+/-]{8,}/gi, "Bearer [REDACTED]")
    .replace(/mongodb(?:\+srv)?:\/\/\S+/gi, "[REDACTED_URI]");
}

export function isPlaceholderApiKey(rawKey?: string): boolean {
  const trimmed = (rawKey ?? "").trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (PLACEHOLDER_KEYS.has(lower)) return true;
  if (lower.startsWith("<") && lower.endsWith(">")) return true;
  if (lower.startsWith("your_") || lower.startsWith("your-")) return true;
  return false;
}

interface ProviderState {
  client: OpenAI | null;
  clientApiKey: string | null;
  lastError: AIProviderErrorSummary | null;
  clientFactoryForTesting: (() => OpenAI) | null;
}

const globalForAI = globalThis as typeof globalThis & {
  __sentimentiqAIState?: ProviderState;
};

function getState(): ProviderState {
  if (!globalForAI.__sentimentiqAIState) {
    globalForAI.__sentimentiqAIState = {
      client: null,
      clientApiKey: null,
      lastError: null,
      clientFactoryForTesting: null,
    };
  }
  return globalForAI.__sentimentiqAIState;
}

export function setOpenAIClientFactoryForTesting(
  factory: (() => OpenAI) | null,
): void {
  const state = getState();
  state.clientFactoryForTesting = factory;
  state.client = null;
  state.clientApiKey = null;
}

export function resetAIProviderStateForTesting(): void {
  const state = getState();
  state.client = null;
  state.clientApiKey = null;
  state.lastError = null;
  state.clientFactoryForTesting = null;
}

export function recordAIProviderSuccess(): void {
  getState().lastError = null;
}

export function recordAIProviderFailure(
  error: AIProviderError,
  operation?: AIOperation,
): void {
  getState().lastError = {
    message: redactAISecrets(error.message).slice(0, 300),
    code: error.code,
    operation: operation ?? error.operation,
    retryable: error.retryable,
    occurredAt: new Date().toISOString(),
  };
}

export function getAIConfig(): {
  configured: boolean;
  model: string;
  mode: "ai" | "demo";
  providerStatus: AIProviderStatus;
  requiresApiKey: boolean;
  lastError: AIProviderErrorSummary | null;
} {
  const rawKey = process.env.OPENAI_API_KEY?.trim() ?? "";
  const isPlaceholder = isPlaceholderApiKey(rawKey);
  const configured = Boolean(rawKey) && !isPlaceholder;
  const state = getState();

  let providerStatus: AIProviderStatus;
  if (!configured) {
    providerStatus = isPlaceholder ? "unconfigured" : "demo";
  } else if (state.lastError) {
    providerStatus = "error";
  } else {
    providerStatus = "live";
  }

  return {
    configured,
    model: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
    mode: configured ? "ai" : "demo",
    providerStatus,
    requiresApiKey: !configured,
    lastError: configured ? state.lastError : null,
  };
}

export function getOpenAIClient(): OpenAI {
  const state = getState();
  if (state.clientFactoryForTesting) {
    return state.clientFactoryForTesting();
  }

  const rawKey = process.env.OPENAI_API_KEY?.trim() ?? "";
  if (!rawKey || isPlaceholderApiKey(rawKey)) {
    throw new AIProviderError({
      message: "OPENAI_API_KEY is not configured on the server.",
      code: "MISSING_API_KEY",
      httpStatus: 503,
      retryable: false,
    });
  }

  if (!state.client || state.clientApiKey !== rawKey) {
    state.client = new OpenAI({
      apiKey: rawKey,
      timeout: 30_000,
      maxRetries: 0,
    });
    state.clientApiKey = rawKey;
  }

  return state.client;
}

function parseRetryAfterMs(headers: unknown): number | undefined {
  if (!headers || typeof headers !== "object") return undefined;
  let raw: string | null = null;
  if ("get" in headers && typeof (headers as { get?: unknown }).get === "function") {
    raw = (headers as { get: (k: string) => string | null }).get("retry-after");
  } else if ("retry-after" in headers) {
    const val = (headers as Record<string, unknown>)["retry-after"];
    raw = typeof val === "string" ? val : null;
  }
  if (!raw) return undefined;
  const seconds = Number(raw);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 5_000);
  }
  return undefined;
}

function extractStatusCode(error: unknown): number | undefined {
  if (error instanceof OpenAI.APIError && typeof error.status === "number") {
    return error.status;
  }
  if (
    error &&
    typeof error === "object" &&
    "status" in error &&
    typeof (error as { status?: unknown }).status === "number"
  ) {
    return (error as { status: number }).status;
  }
  return undefined;
}

export function classifyAIError(
  error: unknown,
  operation: AIOperation = "analyze",
): AIProviderError {
  if (error instanceof AIProviderError) {
    return error;
  }

  const status = extractStatusCode(error);
  const headers =
    error && typeof error === "object" && "headers" in error
      ? (error as { headers?: unknown }).headers
      : undefined;
  const retryAfterMs = parseRetryAfterMs(headers);

  if (status === 401 || status === 403) {
    return new AIProviderError({
      message:
        "OpenAI rejected the configured API key (401/403). Verify OPENAI_API_KEY on the server.",
      code: "INVALID_API_KEY",
      httpStatus: 502,
      retryable: false,
      operation,
    });
  }

  if (status === 429) {
    return new AIProviderError({
      message:
        "OpenAI rate limit reached (429). Wait a moment, then retry the operation.",
      code: "RATE_LIMITED",
      httpStatus: 429,
      retryable: true,
      operation,
      retryAfterMs,
    });
  }

  if (status === 400 || status === 404 || status === 422) {
    return new AIProviderError({
      message:
        `OpenAI rejected the request (${status}). Verify OPENAI_MODEL and input parameters.`,
      code: "INVALID_REQUEST",
      httpStatus: 400,
      retryable: false,
      operation,
    });
  }

  if (status === 408) {
    return new AIProviderError({
      message: "The OpenAI request timed out (408). Retry in a moment.",
      code: "TIMEOUT",
      httpStatus: 504,
      retryable: true,
      operation,
    });
  }

  if (typeof status === "number" && status >= 500) {
    return new AIProviderError({
      message: `OpenAI service is temporarily unavailable (${status}). Retry in a moment.`,
      code: "SERVICE_UNAVAILABLE",
      httpStatus: 503,
      retryable: true,
      operation,
      retryAfterMs,
    });
  }

  const name = error instanceof Error ? error.name : "";
  const rawMessage = error instanceof Error ? error.message : String(error ?? "");

  if (
    name === "AbortError" ||
    name === "APIConnectionTimeoutError" ||
    /timeout|timed out|aborted/i.test(rawMessage)
  ) {
    return new AIProviderError({
      message: "The AI provider request timed out before returning a response.",
      code: "TIMEOUT",
      httpStatus: 504,
      retryable: true,
      operation,
    });
  }

  const errCode =
    error && typeof error === "object" && "code" in error
      ? String((error as { code?: unknown }).code ?? "")
      : "";

  if (
    name === "APIConnectionError" ||
    /ECONNRESET|ETIMEDOUT|ENOTFOUND|ECONNREFUSED|EAI_AGAIN/i.test(errCode) ||
    /network|connection|fetch failed|socket hang up|ECONNRESET|ENOTFOUND/i.test(rawMessage)
  ) {
    return new AIProviderError({
      message:
        "Unable to reach the OpenAI API due to a network error. Check connectivity and retry.",
      code: "NETWORK_ERROR",
      httpStatus: 503,
      retryable: true,
      operation,
    });
  }

  return new AIProviderError({
    message:
      "The AI provider could not complete this request. Retry in a moment or review Settings.",
    code: "PROVIDER_ERROR",
    httpStatus: 502,
    retryable: false,
    operation,
  });
}

export function friendlyAIError(error: unknown): string {
  return classifyAIError(error).message;
}
