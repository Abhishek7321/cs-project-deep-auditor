# IDEA.md — Autonomous Multi-Agent CS Project Auditing System

## 1. Core Problem & Objective

Computer Science Assistant Professors regularly evaluate undergraduate and postgraduate major project reports spanning diverse technical domains:
- **AI / ML / LLM** (RAG pipelines, fine-tuning, computer vision, multi-agent systems)
- **Full-Stack / Web / Mobile** (distributed APIs, real-time apps, state management, cloud deployments)
- **Cybersecurity** (intrusion detection, cryptography, auth protocols, vulnerability scanners)
- **Systems / IoT** (embedded telemetry, edge-to-cloud pipelines, custom schedulers, OS/kernel tooling)

### Why Standard "Chat with PDF" Wrappers Fail
Generic LLM PDF wrappers are inadequate for academic viva voce and rigorous technical evaluation because they:
1. **Summarize surface-level prose** instead of reconstructing the underlying computer science mechanics.
2. **Ask generic textbook questions** (e.g., *"What is 3NF?"*, *"Explain how React works"*, *"What is overfitting?"*) that a student can answer from rote memorization without having built the system.
3. **Ignore visual artifacts** such as system architecture diagrams, ER schemas, sequence diagrams, and evaluation plots embedded in the PDF.
4. **Miss cross-layer contradictions** (e.g., claiming real-time low-latency IoT streaming while using synchronous blocking HTTP polling and unindexed SQL joins).
5. **Lack authorship verification**—failing to detect copy-pasted boilerplate, mismatched terminology, or ungrounded performance claims.

### Objective
Build a production-grade, autonomous multi-agent auditing engine that acts as a **rigorous CS faculty co-examiner**, dissecting student project reports into their core computer science foundations and generating a verifiable, citation-grounded Viva & Technical Evaluation Rubric.

---

## 2. Our Solution: Autonomous Multi-Agent Auditing Engine

Powered by **LangGraph.js (`@langchain/langgraph`)**, the system ingests a student project PDF (including visual architecture/ER diagrams), extracts a structured, page-indexed **System Blueprint**, and fans out across specialized CS domain agents to produce a **CS Fundamentals Architectural X-Ray** (the primary evaluation view) across five explicit pillars—mapping *Where Used*, *Mechanisms & How It Works*, *Bottlenecks & Risks*, and *Architectural Improvements*:
- **DSA (Data Structures & Algorithms)** (time/space complexity of core algorithms, data structure choices, caching, sliding windows, graph/search structures)
- **DBMS (Data Modeling, Storage & Pipelines)** (schema design, indexing, transactions, isolation levels, query plans, data/ML pipeline leakage)
- **OS (Processes, Threads, Concurrency & Memory)** (concurrency, threads/event loops, GIL, memory/VRAM allocation, IPC, scheduling, I/O blocking)
- **Computer Networks (Protocols, I/O, Latency & APIs)** (protocols, latency/throughput bottlenecks, TLS/auth flows, WebSockets/gRPC/REST trade-offs, fault tolerance)
- **Domain & Security Architecture** (ML training/eval rigor, RAG chunking/retrieval, cryptographic primitives, threat models, embedded/IoT constraints)

An **Inquisitor Agent** then synthesizes the 5 CS Pillar X-Rays into a **Targeted Viva & Evaluation Rubric** (10–12 deep questions), while an **Adversarial Critic Agent** scores every question on technical depth and surgical page-citation grounding—forcing targeted regeneration in a cyclic self-correction loop until quality thresholds are met.

```mermaid
flowchart TD
    A["PDF Upload (In-Memory Buffer)"] --> B["SHA-256 Deduplication Cache (Neon DB)"]
    B -->|Cache Hit| Z["Instant Rubric Load"]
    B -->|Cache Miss| C["Agent 1: Architect (Native PDF -> Page-Indexed JSON Blueprint)"]
    C --> D1["Agent 2A: DBMS & DSA Auditor"]
    C --> D2["Agent 2B: OS & Networks Auditor"]
    C --> D3["Agent 2C: Domain Internals Auditor"]
    D1 --> E["Agent 3: Professor Inquisitor (Viva & Conflict Synthesis)"]
    D2 --> E
    D3 --> E
    E --> F["Agent 4: Adversarial Critic (1-10 Scoring)"]
    F -->|"Score < 8 (Max 2 Loops)"| E
    F -->|"All >= 8 or Max Loops Reached"| G["Persist Audit & Stream Final Rubric"]
```

---

## 3. Core Capabilities

1. **SHA-256 Deduplication Cache**
   - Computes a cryptographic SHA-256 hash of the uploaded PDF buffer in memory.
   - Checks Neon Serverless PostgreSQL for an existing audit matching the hash and evaluation mode, returning cached results immediately to eliminate redundant LLM cost and latency.

2. **Page-Indexed Citation Grounding**
   - Preserves exact page numbers, section headers, and figure/table identifiers during PDF ingestion.
   - Every architectural claim, gap, and rubric question is anchored to a verifiable **Report Anchor** (e.g., `Page 14, Section 3.2, Figure 4`).

3. **Parallel Domain Analysis**
   - Fans out the compact JSON System Blueprint concurrently to specialized CS pillar auditors (`DBMS & DSA`, `OS & Computer Networks`, `Domain Internals`) so each pillar receives dedicated reasoning depth without hitting single-prompt context dilution.

4. **Cross-Pillar Conflict Probing**
   - Identifies contradictions *between* layers (e.g., high-concurrency claims in the Networks layer paired with SQLite file-locking in the DBMS layer, or stateless JWT claims paired with server-side session bottlenecks).

5. **"Authorship / Copy-Paste Trap" Questions**
   - Generates targeted diagnostic questions designed to verify whether the student actually engineered the system—probing undocumented hyperparameters, abrupt library/stack switches, missing error-handling paths, or suspiciously generic/boilerplate sections.

6. **Academic Methodology Critique**
   - Evaluates the rigor of the student's experimental design, baseline comparisons, ablation studies, dataset leakage risks, threat models, and reproducibility.

7. **Live SSE Agent Execution Timeline**
   - Streams real-time Server-Sent Events (SSE) to the UI as each LangGraph node starts, completes, or enters a Critic-driven revision loop, complete with a collapsible Agent Debate Log.

8. **Plug-and-Play Model Engine (Free Multi-Agent vs. BYOK Claude API)**
   - **Free-Tier Multi-Agent Routing (Default):** Routes native full-PDF multimodal blueprint extraction to **Gemini 3.8 Flash** and fans out compact JSON reasoning tasks across rate-limit-aware **Groq** and **Gemini** models.
   - **BYOK Claude API Mode:** Allows professors to supply their own Anthropic API key (stored/passed securely per session or encrypted preference) to route synthesis and adversarial critique through Claude models without changing any graph logic.
