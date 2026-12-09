import type { z } from "zod";
import { zodResponseFormat } from "openai/helpers/zod";
import {
  AIProviderError,
  classifyAIError,
  getAIConfig,
  getOpenAIClient,
  recordAIProviderFailure,
  recordAIProviderSuccess,
  redactAISecrets,
  type AIOperation,
} from "@/lib/ai/config";
import { sleep } from "@/lib/utils";

export interface ExecuteStructuredAIOptions<T> {
  operation: AIOperation;
  systemPrompt: string;
  userPrompt: string;
  schemaName: string;
  schema: z.ZodType<T>;
  maxCompletionTokens?: number;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
}

export interface ExecuteStructuredAIResult<T> {
  data: T;
  model: string;
  mode: "ai";
  attempts: number;
}

const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_MAX_RETRIES = 2;
const DEFAULT_BASE_DELAY_MS = 400;

function extractCandidatePayload(choice: unknown): {
  refusal: string | null;
  rawParsed: unknown;
  rawContent: string | null;
} {
  if (!choice || typeof choice !== "object") {
    return { refusal: null, rawParsed: null, rawContent: null };
  }
  const message = (choice as { message?: Record<string, unknown> }).message;
  if (!message || typeof message !== "object") {
    return { refusal: null, rawParsed: null, rawContent: null };
  }

  const refusal =
    typeof message.refusal === "string" && message.refusal.trim()
      ? message.refusal.trim()
      : null;

  const rawParsed = "parsed" in message ? message.parsed : null;
  const rawContent =
    typeof message.content === "string" ? message.content : null;

  return { refusal, rawParsed, rawContent };
}

async function runSingleStructuredAttempt<T>(
  options: ExecuteStructuredAIOptions<T>,
  model: string,
  timeoutMs: number,
): Promise<T> {
  const client = getOpenAIClient();
  const controller = new AbortController();
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      controller.abort(new Error(`AI request timed out after ${timeoutMs}ms`));
      reject(
        new AIProviderError({
          message: `The AI provider request timed out after ${Math.round(timeoutMs / 1000)}s.`,
          code: "TIMEOUT",
          httpStatus: 504,
          retryable: true,
          operation: options.operation,
        }),
      );
    }, timeoutMs);
  });

  try {
    const requestPromise = client.chat.completions.parse(
      {
        model,
        messages: [
          { role: "system", content: options.systemPrompt },
          { role: "user", content: options.userPrompt },
        ],
        response_format: zodResponseFormat(options.schema, options.schemaName),
        max_completion_tokens: options.maxCompletionTokens ?? 1200,
      },
      { signal: controller.signal },
    );

    const completion = await Promise.race([requestPromise, timeoutPromise]);
    const choice = completion?.choices?.[0];
    const { refusal, rawParsed, rawContent } = extractCandidatePayload(choice);

    if (refusal) {
      throw new AIProviderError({
        message: `OpenAI refused the ${options.operation} request: ${redactAISecrets(refusal).slice(0, 180)}`,
        code: "AI_REFUSAL",
        httpStatus: 422,
        retryable: false,
        operation: options.operation,
      });
    }

    let candidate: unknown = rawParsed;
    if (candidate === null || candidate === undefined) {
      const trimmedContent = rawContent?.trim() ?? "";
      if (!trimmedContent) {
        throw new AIProviderError({
          message: `OpenAI returned an empty ${options.operation} response.`,
          code: "EMPTY_AI_RESPONSE",
          httpStatus: 502,
          retryable: false,
          operation: options.operation,
        });
      }

      try {
        candidate = JSON.parse(trimmedContent);
      } catch {
        throw new AIProviderError({
          message: `OpenAI returned malformed JSON for ${options.operation}.`,
          code: "INVALID_AI_RESPONSE",
          httpStatus: 502,
          retryable: false,
          operation: options.operation,
        });
      }
    }

    const validated = options.schema.safeParse(candidate);
    if (!validated.success) {
      throw new AIProviderError({
        message: `OpenAI returned ${options.operation} output that failed schema validation.`,
        code: "INVALID_AI_RESPONSE",
        httpStatus: 502,
        retryable: false,
        operation: options.operation,
      });
    }

    return validated.data;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

/**
 * Executes a structured OpenAI completion with bounded exponential backoff retries
 * and strict request timeout enforcement. Never falls back silently to Demo Mode.
 */
export async function executeStructuredAI<T>(
  options: ExecuteStructuredAIOptions<T>,
): Promise<ExecuteStructuredAIResult<T>> {
  const config = getAIConfig();
  if (!config.configured) {
    throw new AIProviderError({
      message: "OPENAI_API_KEY is not configured on the server.",
      code: "MISSING_API_KEY",
      httpStatus: 503,
      retryable: false,
      operation: options.operation,
    });
  }

  const maxRetries = Math.max(0, Math.min(options.maxRetries ?? DEFAULT_MAX_RETRIES, 4));
  const timeoutMs = Math.max(10, options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const baseDelayMs = Math.max(1, options.baseDelayMs ?? DEFAULT_BASE_DELAY_MS);

  let lastError: AIProviderError | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      const data = await runSingleStructuredAttempt(
        options,
        config.model,
        timeoutMs,
      );
      recordAIProviderSuccess();
      return {
        data,
        model: config.model,
        mode: "ai",
        attempts: attempt + 1,
      };
    } catch (error) {
      const classified = classifyAIError(error, options.operation);
      lastError = classified;

      const hasMoreAttempts = classified.retryable && attempt < maxRetries;
      if (!hasMoreAttempts) {
        recordAIProviderFailure(classified, options.operation);
        throw classified;
      }

      const backoffMs = classified.retryAfterMs ?? Math.min(baseDelayMs * 2 ** attempt, 5_000);
      await sleep(backoffMs);
    }
  }

  const finalError =
    lastError ??
    new AIProviderError({
      message: "AI request failed after bounded retries.",
      code: "PROVIDER_ERROR",
      httpStatus: 502,
      retryable: false,
      operation: options.operation,
    });
  recordAIProviderFailure(finalError, options.operation);
  throw finalError;
}
