# INSTRUCTIONS.md — Engineering Rules, Guardrails & Build Protocol

Every agent and contributor working on this repository MUST strictly adhere to the architectural rules, depth standards, and milestone workflow below.

---

## 1. Architectural Rules & Depth Enforcement

### 1.1 LangGraph.js Orchestration (No Monolithic Calls)
- **NEVER** use a single monolithic LLM call or basic linear prompt chaining.
- **MUST** use `@langchain/langgraph` with a strongly typed shared state (`StateAnnotation`).
- **MUST** implement parallel fan-out nodes for CS pillars (`Agent 2A: DBMS/DSA`, `Agent 2B: OS/CN`, `Agent 2C: Domain Internals`) that merge into `Agent 3: Professor Inquisitor`.
- **MUST** implement a conditional cyclic edge between `Agent 3 (Professor Inquisitor)` and `Agent 4 (Adversarial Critic)`:
  - The Critic scores every generated question on a `1–10` scale across grounding, depth, and anti-textbook rigor.
  - Any question scoring `< 8` triggers targeted regeneration for only the failing questions.
  - The self-correction loop is strictly capped at **2 revision iterations** to bound latency and token usage.

### 1.2 Anti-Textbook & Citation Grounding Rules
- **NEVER** allow generic textbook questions (e.g., *"What is normalization?"*, *"What is React?"*, *"Define TCP vs UDP"*).
- **EVERY** generated question **MUST**:
  1. Cite an exact **Page Number, Section, or Figure/Table** from the report.
  2. Probe **architectural trade-offs**, **failure modes**, **cross-pillar conflicts**, **parameter/ablation traps**, or **authorship verification**.
  3. Include an **Ideal Answer**, a **Student Red-Flag Answer** (what a student who didn't build it or copied it would say), and a **Follow-Up Trap**.

### 1.3 PDF Ingestion & Context Economics
- **NEVER** truncate large PDFs blindly without page indexing.
- **NEVER** send raw 50-page PDF text to rate-limited free models (e.g., Groq).
- **MUST** send the native PDF (or full page-indexed context, including diagrams/figures) to **Gemini 3.8 Flash** in `Agent 1 (Architect)` to extract a compact, page-indexed **JSON System Blueprint**.
- **MUST** pass *only* the compact JSON System Blueprint (not raw PDF pages) to parallel Groq/Gemini sub-agents (`Agents 2A/2B/2C`, `Agent 3`, `Agent 4`).

### 1.4 Zero Local File Storage
- **NEVER** store uploaded PDFs on the local filesystem (no `/tmp` writes, no `public/uploads`, no disk persistence).
- **MUST** process uploaded PDFs strictly as **in-memory buffers** (`ArrayBuffer` / `Buffer`), compute the **SHA-256** hash in memory, and persist structured audit blueprints, rubrics, and metadata in **Neon Serverless PostgreSQL**.

---

## 2. Things NOT To Do

- **NO mock or placeholder data** in production code paths (no hardcoded fake audits, fake SSE events, or stubbed rubric cards).
- **NO hardcoded single-provider lock-in** — model routing must abstract over the configured engine (`Free Multi-Agent: Gemini + Groq` vs. `BYOK Claude API`).
- **NO unvalidated JSON parsing** — every LLM structured output and every agent-to-agent state handoff **MUST** be validated with **Zod** schemas.
- **NO skipping error or rate-limit fallbacks** — handle provider 429s, timeouts, malformed JSON retries, and graceful degradation cleanly, surfacing clear status in the SSE stream.
- **NO silent failures** — surface actionable errors to the UI without crashing the SSE stream or leaving the database in a partial state.

---

## 3. Step-by-Step Build Protocol

This project is built in **strictly gated milestones**. Future agents must **STOP and wait for explicit user approval** after completing each milestone before starting the next phase.

1. **Step 1 — Foundational Architecture Docs (Current):** `IDEA.md`, `INSTRUCTIONS.md`, `DESIGN.md`.
2. **Step 2 — Project Scaffolding, Dependencies & Database Schema:** Next.js / TypeScript setup, LangGraph.js, Zod, Neon Serverless PostgreSQL connection & Drizzle/SQL schema, environment validation.
3. **Step 3 — Model Router, PDF In-Memory Ingestion & SHA-256 Cache:** Provider abstraction (Gemini 3.8 Flash, Groq, BYOK Claude), in-memory PDF hashing, Neon cache lookup.
4. **Step 4 — LangGraph.js Multi-Agent Engine & Zod Contracts:** `StateAnnotation`, Agent 1 (Architect), parallel Agents 2A/2B/2C, Agent 3 (Inquisitor), Agent 4 (Adversarial Critic cyclic loop), and SSE event emitter.
5. **Step 5 — API Routes & Real-Time SSE Streaming:** Upload/audit endpoint, history/fetch endpoints, Printable Viva Sheet export, BYOK key handling.
6. **Step 6 — Frontend Workspace UI:** Left Sidebar, Top Bar (Mode Switcher + Engine Modal), Live SSE Timeline + Debate Log, Evaluation Workspace (Executive Banner, Pillar Tabs, Rubric Cards, Printable View).
7. **Step 7 — End-to-End Verification & Polish:** Real PDF audit testing, error/rate-limit fallback verification, responsive & print CSS checks.
