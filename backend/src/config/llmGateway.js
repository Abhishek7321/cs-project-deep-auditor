import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";
import Groq from "groq-sdk";
import { env } from "./env.js";

const geminiClient = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
const groqClient = new Groq({ apiKey: env.GROQ_API_KEY });

const FREE_ROUTING = {
  ARCHITECT: { provider: "gemini", model: "gemini-3.8-flash" },
  DOMAIN_ANALYST: { provider: "groq", model: "qwen/qwen3.8-27b" },
  INQUISITOR: { provider: "groq", model: "openai/gpt-oss-120b" },
  CRITIC: { provider: "gemini", model: "gemini-3.5-flash-lite" },
};

const FALLBACK_GEMINI_MODEL = "gemini-3.5-flash-lite";
const CIRCUIT_OPEN_MS = 5 * 60 * 1000;
const circuitOpenUntil = new Map();

const CLAUDE_ROUTING = {
  ARCHITECT: "claude-sonnet-5-5",
  DOMAIN_ANALYST: "claude-haiku-5-5",
  INQUISITOR: "claude-sonnet-5-5",
  CRITIC: "claude-sonnet-5-5",
};

/**
 * Strip markdown fences and attempt lightweight JSON repair for LLM outputs.
 */
function parseAndRepairJson(rawText) {
  if (!rawText || typeof rawText !== "string") {
    throw new Error("LLM returned empty response.");
  }

  let cleaned = rawText.trim();

  // Strip ```json ... ``` or ``` ... ``` wrappers
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  }

  try {
    return JSON.parse(cleaned);
  } catch {
    // Extract outermost JSON object or array
    const firstBrace = cleaned.indexOf("{");
    const firstBracket = cleaned.indexOf("[");
    let start = -1;
    let end = -1;

    if (
      firstBrace !== -1 &&
      (firstBracket === -1 || firstBrace < firstBracket)
    ) {
      start = firstBrace;
      end = cleaned.lastIndexOf("}");
    } else if (firstBracket !== -1) {
      start = firstBracket;
      end = cleaned.lastIndexOf("]");
    }

    if (start !== -1 && end > start) {
      let candidate = cleaned.slice(start, end + 1);
      // Remove trailing commas before } or ]
      candidate = candidate.replace(/,\s*([}\]])/g, "$1");
      return JSON.parse(candidate);
    }

    throw new Error("Unable to parse valid JSON from LLM output.");
  }
}

function withTimeout(promise, ms, label) {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`${label} timed out after ${ms}ms`));
    }, ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() =>
    clearTimeout(timer)
  );
}

function isRateLimitOrTransientError(error) {
  const status =
    error?.status ??
    error?.statusCode ??
    error?.code ??
    error?.error?.code;
  const errorStatus = String(error?.error?.status || "").toUpperCase();
  const message = String(error?.message || "").toLowerCase();
  return (
    status === 429 ||
    status === 503 ||
    errorStatus === "UNAVAILABLE" ||
    error?.name === "ServerError" ||
    message.includes("429") ||
    message.includes("503") ||
    message.includes("unavailable") ||
    message.includes("high demand") ||
    message.includes("overloaded") ||
    message.includes("rate limit") ||
    message.includes("quota") ||
    message.includes("too many requests") ||
    message.includes("resource_exhausted") ||
    message.includes("timeout") ||
    message.includes("timed out")
  );
}

const ROLE_FALLBACK_CHAINS = {
  ARCHITECT: [
    { provider: "gemini", model: "gemini-3.8-flash" },
    { provider: "gemini", model: "gemini-3.5-flash-lite" },
    { provider: "groq", model: "qwen/qwen3.8-27b" },
    { provider: "groq", model: "openai/gpt-oss-120b" },
  ],
  DOMAIN_ANALYST: [
    { provider: "groq", model: "qwen/qwen3.8-27b" },
    { provider: "gemini", model: "gemini-3.5-flash-lite" },
    { provider: "groq", model: "openai/gpt-oss-120b" },
  ],
  INQUISITOR: [
    { provider: "groq", model: "openai/gpt-oss-120b" },
    { provider: "gemini", model: "gemini-3.5-flash-lite" },
    { provider: "groq", model: "qwen/qwen3.8-27b" },
  ],
  CRITIC: [
    { provider: "gemini", model: "gemini-3.5-flash-lite" },
    { provider: "groq", model: "qwen/qwen3.8-27b" },
    { provider: "groq", model: "openai/gpt-oss-120b" },
  ],
};

async function invokeCandidate(candidate, { systemPrompt, userPrompt, pdfBase64 }) {
  const key = `${candidate.provider}:${candidate.model}`;
  if (candidate.provider === "gemini") {
    return withTimeout(
      invokeGemini({
        model: candidate.model,
        systemPrompt,
        userPrompt,
        pdfBase64,
      }),
      35000,
      key
    );
  }
  // Groq is text-only: strip binary pdfBase64 and use text corpus in userPrompt
  return withTimeout(
    invokeGroq({
      model: candidate.model,
      systemPrompt,
      userPrompt,
    }),
    35000,
    key
  );
}

async function invokeGemini({ model, systemPrompt, userPrompt, pdfBase64 }) {
  const parts = [];
  if (pdfBase64) {
    parts.push({
      inlineData: {
        mimeType: "application/pdf",
        data: pdfBase64,
      },
    });
  }
  parts.push({ text: userPrompt });

  const response = await geminiClient.models.generateContent({
    model,
    contents: [{ role: "user", parts }],
    config: {
      systemInstruction: systemPrompt,
      responseMimeType: "application/json",
      temperature: 0.2,
    },
  });

  return response.text;
}

async function invokeGroq({ model, systemPrompt, userPrompt }) {
  const completion = await groqClient.chat.completions.create({
    model,
    messages: [
      {
        role: "system",
        content: `${systemPrompt}\n\nRespond strictly with valid JSON.`,
      },
      { role: "user", content: userPrompt },
    ],
    response_format: { type: "json_object" },
    temperature: 0.2,
  });

  return completion.choices?.[0]?.message?.content ?? "";
}

async function invokeClaude({
  apiKey,
  model,
  systemPrompt,
  userPrompt,
  pdfBase64,
}) {
  const anthropic = new Anthropic({ apiKey });
  const content = [];

  if (pdfBase64) {
    content.push({
      type: "document",
      source: {
        type: "base64",
        media_type: "application/pdf",
        data: pdfBase64,
      },
    });
  }
  content.push({ type: "text", text: userPrompt });

  const message = await anthropic.messages.create({
    model,
    max_tokens: 4096,
    system: `${systemPrompt}\n\nRespond strictly with valid JSON only, with no prose outside the JSON.`,
    messages: [{ role: "user", content }],
    temperature: 0.2,
  });

  return message.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("\n");
}

/**
 * Unified multi-provider structured JSON gateway with BYOK Claude support,
 * free-tier Gemini + Groq routing, automatic rate-limit failover, JSON repair,
 * and strict Zod validation.
 *
 * @template T
 * @param {object} params
 * @param {"ARCHITECT"|"DOMAIN_ANALYST"|"INQUISITOR"|"CRITIC"} params.role
 * @param {string} params.systemPrompt
 * @param {string} params.userPrompt
 * @param {string} [params.pdfBase64]
 * @param {import("zod").ZodType<T>} params.zodSchema
 * @param {string} [params.claudeApiKey]
 * @returns {Promise<{ data: T, providerUsed: string, modelUsed: string, durationMs: number }>}
 */
export async function callStructuredLLM({
  role,
  systemPrompt,
  userPrompt,
  pdfBase64,
  zodSchema,
  claudeApiKey,
}) {
  const start = Date.now();
  const isByok = Boolean(claudeApiKey && claudeApiKey.trim().length > 0);

  let rawText = "";
  let providerUsed = "";
  let modelUsed = "";
  let activeCandidate = null;
  let candidateChain = [];

  if (isByok) {
    modelUsed = CLAUDE_ROUTING[role] ?? "claude-sonnet-5-5";
    providerUsed = `anthropic:${modelUsed}`;
    rawText = await invokeClaude({
      apiKey: claudeApiKey.trim(),
      model: modelUsed,
      systemPrompt,
      userPrompt,
      pdfBase64,
    });
  } else {
    candidateChain = ROLE_FALLBACK_CHAINS[role];
    if (!candidateChain) {
      throw new Error(`Unknown LLM role: ${role}`);
    }

    const now = Date.now();
    const availableCandidates = candidateChain.filter((c) => {
      const openUntil = circuitOpenUntil.get(`${c.provider}:${c.model}`);
      return !openUntil || now >= openUntil;
    });
    const toTry =
      availableCandidates.length > 0 ? availableCandidates : candidateChain;

    let lastError = null;
    for (let i = 0; i < toTry.length; i += 1) {
      const candidate = toTry[i];
      const key = `${candidate.provider}:${candidate.model}`;
      try {
        rawText = await invokeCandidate(candidate, {
          systemPrompt,
          userPrompt,
          pdfBase64,
        });
        activeCandidate = candidate;
        modelUsed = candidate.model;
        providerUsed =
          i === 0 && availableCandidates.length === candidateChain.length
            ? key
            : `${key} (failover)`;
        break;
      } catch (error) {
        lastError = error;
        if (!isRateLimitOrTransientError(error)) {
          throw error;
        }
        circuitOpenUntil.set(key, Date.now() + CIRCUIT_OPEN_MS);
        console.warn(
          `[llmGateway] Circuit opened for ${key} for 5m (${error.message}). Trying next provider...`
        );
      }
    }

    if (!activeCandidate) {
      throw lastError || new Error(`All providers failed for role ${role}`);
    }
  }

  try {
    const parsedJson = parseAndRepairJson(rawText);
    const validated = zodSchema.parse(parsedJson);
    return {
      data: validated,
      providerUsed,
      modelUsed,
      durationMs: Date.now() - start,
    };
  } catch (validationError) {
    // One-shot repair retry if JSON or Zod validation failed
    const repairPrompt = `${userPrompt}\n\nYour previous output failed JSON/schema validation with error:\n${validationError.message}\nReturn ONLY valid JSON matching the exact schema.`;
    let retryText = "";

    if (isByok) {
      retryText = await withTimeout(
        invokeClaude({
          apiKey: claudeApiKey.trim(),
          model: modelUsed,
          systemPrompt,
          userPrompt: repairPrompt,
          pdfBase64,
        }),
        60000,
        `anthropic:${modelUsed} (retry)`
      );
    } else {
      const retryCandidates = [
        activeCandidate,
        ...candidateChain.filter(
          (c) =>
            `${c.provider}:${c.model}` !==
            `${activeCandidate.provider}:${activeCandidate.model}`
        ),
      ];
      let retryErr = null;
      for (const candidate of retryCandidates) {
        try {
          retryText = await invokeCandidate(candidate, {
            systemPrompt,
            userPrompt: repairPrompt,
            pdfBase64,
          });
          modelUsed = candidate.model;
          providerUsed = `${candidate.provider}:${candidate.model} (retried)`;
          retryErr = null;
          break;
        } catch (err) {
          retryErr = err;
          if (isRateLimitOrTransientError(err)) {
            circuitOpenUntil.set(
              `${candidate.provider}:${candidate.model}`,
              Date.now() + CIRCUIT_OPEN_MS
            );
          }
        }
      }
      if (retryErr) {
        throw retryErr;
      }
    }

    const parsedRetry = parseAndRepairJson(retryText);
    const validatedRetry = zodSchema.parse(parsedRetry);
    return {
      data: validatedRetry,
      providerUsed,
      modelUsed,
      durationMs: Date.now() - start,
    };
  }
}
