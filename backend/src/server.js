import cors from "cors";
import express from "express";
import { z } from "zod";
import { checkDbHealth } from "./config/db.js";
import { env } from "./config/env.js";
import { callStructuredLLM } from "./config/llmGateway.js";
import projectRoutes from "./routes/projectRoutes.js";

const app = express();

const allowedOrigins = (process.env.FRONTEND_URL || env.FRONTEND_URL)
  .split(",")
  .map((u) => u.trim().replace(/\/+$/, ""))
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) {
        return callback(null, true);
      }
      const normalized = origin.replace(/\/+$/, "");
      if (
        normalized === "http://localhost:5173" ||
        allowedOrigins.includes(normalized) ||
        /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(normalized) ||
        /^https:\/\/[a-zA-Z0-9.-]+\.(netlify\.app|vercel\.app)$/.test(normalized)
      ) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked origin: ${origin}`));
    },
    credentials: true,
    allowedHeaders: ["Content-Type", "x-anthropic-key", "x-claude-api-key"],
  })
);
app.use(express.json({ limit: "2mb" }));

app.use("/api/projects", projectRoutes);

app.get("/", (_req, res) => {
  res.json({
    service: "cs-report-analyser-backend",
    status: "running",
    endpoints: {
      health: "/health",
      diagnostics: "/api/diagnostics",
    },
  });
});

app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "cs-report-analyser-backend",
    timestamp: new Date().toISOString(),
  });
});

const diagnosticJsonSchema = z.object({
  status: z.string(),
  provider: z.string(),
  echo: z.string(),
});

app.get("/api/diagnostics", async (_req, res) => {
  const [dbResult, geminiResult, groqResult] = await Promise.all([
    checkDbHealth(),
    callStructuredLLM({
      role: "CRITIC",
      systemPrompt:
        "You are a diagnostics probe. Return JSON with fields: status ('ok'), provider ('gemini'), echo ('pong').",
      userPrompt: "Return the diagnostic JSON object now.",
      zodSchema: diagnosticJsonSchema,
    })
      .then((resData) => ({ ok: true, ...resData }))
      .catch((err) => ({ ok: false, error: err.message })),
    callStructuredLLM({
      role: "DOMAIN_ANALYST",
      systemPrompt:
        "You are a diagnostics probe. Return JSON with fields: status ('ok'), provider ('groq'), echo ('pong').",
      userPrompt: "Return the diagnostic JSON object now.",
      zodSchema: diagnosticJsonSchema,
    })
      .then((resData) => ({
        ok: resData.providerUsed.startsWith("groq:"),
        failoverTriggered: resData.providerUsed.includes("failover"),
        ...resData,
      }))
      .catch((err) => ({ ok: false, error: err.message })),
  ]);

  const allOk = dbResult.ok && geminiResult.ok && groqResult.ok;

  res.status(allOk ? 200 : 207).json({
    overallStatus: allOk ? "healthy" : "degraded",
    timestamp: new Date().toISOString(),
    checks: {
      neonPostgres: dbResult,
      gemini: geminiResult,
      groq: groqResult,
    },
  });
});

app.use((err, _req, res, _next) => {
  console.error("Unhandled server error:", err.message);
  res.status(500).json({
    error: err.message || "Internal server error",
  });
});

const PORT = Number(process.env.PORT) || env.PORT || 5050;

app.listen(PORT, "0.0.0.0", () => {
  console.log(
    `CS Report Analyser backend listening on http://0.0.0.0:${PORT}`
  );
});
