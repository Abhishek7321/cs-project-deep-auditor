import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(5050),
  DATABASE_URL: z
    .string()
    .min(1, "DATABASE_URL is required for Neon Serverless PostgreSQL"),
  GEMINI_API_KEY: z
    .string()
    .min(1, "GEMINI_API_KEY is required for Free Multi-Model mode"),
  GROQ_API_KEY: z
    .string()
    .min(1, "GROQ_API_KEY is required for Free Multi-Model mode"),
  FRONTEND_URL: z.string().min(1).default("http://localhost:5173"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("❌ Invalid environment configuration:");
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join(".")}: ${issue.message}`);
  }
  console.error(
    "Check backend/.env against backend/.env.example and restart the server."
  );
  process.exit(1);
}

export const env = parsed.data;
