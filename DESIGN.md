# DESIGN.md — Visual System & Workspace UX Architecture

## 1. Visual & UX Philosophy

The interface is designed for a **university CS professor's daily evaluation workflow**—prioritizing high information density without clutter, fast scanning during live viva exams, and zero visual gimmicks.

- **Aesthetic:** Clean, crisp, minimalist academic workspace.
- **Color & Surface:** High-contrast white (`#FFFFFF`) and cool slate (`#F8FAFC`, `#F1F5F9`) surfaces, deep slate ink (`#0F172A`) for primary text, muted slate (`#475569`) for metadata, and crisp `1px` hairline borders (`#E2E8F0`) with subtle translucent glassmorphism on sticky headers/modals.
- **Accent Palette:** Restraint-first academic indigo/blue (`#2563EB`) for active states, amber (`#D97706`) for Critic revision warnings/traps, emerald (`#059669`) for verified/passed checks, and crimson (`#DC2626`) for red-flag answers and critical architectural gaps.
- **Typography:** Clean sans-serif (`Inter` / system UI) for UI chrome and prose, paired with crisp monospace (`JetBrains Mono` / `ui-monospace`) for Page/Section anchors, SHA-256 hashes, latency metrics, and technical identifiers.

---

## 2. Key Workspace Views & Layout

```
+-----------------------------------------------------------------------------------+
| TOP BAR: [App Title] | [Mode: Academic Viva | Architecture Review] | [Model Engine]|
+-------------------+---------------------------------------------------------------+
| LEFT SIDEBAR      | MAIN WORKSPACE                                                |
|                   |                                                               |
| [+ New Audit]     |  1. Upload Dropzone / Live Agent Execution Timeline (SSE)     |
| [Search Audits]   |     - Agent 1 -> Parallel 2A/2B/2C -> Agent 3 <-> Agent 4     |
|                   |     - Collapsible Agent Debate Log                            |
| Audited History:  |                                                               |
| - RAG Bot [AI/ML] |  2. Evaluation Workspace                                      |
| - IoT Mesh [IoT]  |     - Executive Architecture & Academic Gaps Banner           |
| - Auth Proxy [Sec]|     - Pillar Filter Tabs (All, DBMS, OS, CN, DSA, Domain,     |
|                   |       Authorship Traps)                                       |
|                   |     - Expandable Rubric Cards + [Print Viva Sheet] button     |
+-------------------+---------------------------------------------------------------+
```

### 2.1 Left Sidebar (Audit History & Navigation)
- **Primary Action:** Prominent `+ New Report Audit` button at the top to reset the main canvas to the PDF upload state.
- **Search Input:** Instant client/server filtering of past audits by project title, student/team metadata, or SHA-256 prefix.
- **Audited Projects List (from Neon DB):**
  - Displays project title, timestamp, and a compact **Domain Archetype Badge** (`AI/ML/LLM`, `Full-Stack`, `Cybersecurity`, `Systems/IoT`).
  - Clicking any history item loads its cached evaluation immediately without re-running agents.

### 2.2 Top Bar (Mode & Engine Controls)
- **Mode Switcher:** Segmented control toggling between:
  - **Academic Viva Mode:** Emphasizes oral defense questions, student red-flag answers, follow-up traps, and authorship verification.
  - **Architecture Review Mode:** Emphasizes system bottlenecks, cross-pillar conflicts, methodology gaps, and remediation recommendations.
- **Model Engine Settings Modal:** Triggered by a status pill (e.g., `Engine: Free Multi-Agent` or `Engine: BYOK Claude`):
  - **Free Multi-Agent (Default):** Gemini 3.8 Flash (PDF Blueprint) + Groq/Gemini parallel auditors.
  - **BYOK Claude API:** Secure input for the user's Anthropic API key (never persisted in plain text on the server; used per-request/session), with clear fallback behavior.

### 2.3 Live Agent Execution Timeline (SSE)
Displayed during active PDF ingestion and auditing, powered by real-time Server-Sent Events:
- **Vertical Stepper:**
  1. `Cache & Hash Check` (SHA-256 verification)
  2. `Agent 1: Architect` (Native PDF + diagram parsing -> JSON Blueprint)
  3. `Parallel Pillar Auditors` (3 concurrent status lanes: `2A: DBMS & DSA`, `2B: OS & Networks`, `2C: Domain Internals`)
  4. `Agent 3: Professor Inquisitor` <-> `Agent 4: Adversarial Critic` (Displays iteration badge, e.g., `Revision Loop 1/2`, and average Critic score)
- **Collapsible Agent Debate Log:**
  - Expandable monospace/structured drawer showing real-time handoffs, Critic rejections (e.g., *"Q4 scored 6/10: missing Figure reference — regenerating"*), and cross-pillar conflict flags.

### 2.4 Evaluation Workspace
Once the LangGraph run completes (or a cached audit is selected), the workspace renders:
1. **Executive Architecture & Academic Gaps Banner:**
   - Concise summary of the reconstructed system, Domain Archetype, overall methodology rigor score, and top academic gaps.
   - Action button: **`Print Viva Sheet`** (one-click clean print view).
2. **Primary View — CS Fundamentals Architectural X-Ray:**
   - Dedicated structured breakdown across all 5 CS Pillars (`DSA`, `DBMS`, `OS`, `Computer Networks`, `Domain & Security Architecture`), showing **Where Used** (exact module + page citation), **Mechanisms & How It Works** (project-specific behavior & complexity), **Bottlenecks & Risks**, and **Architectural Improvements**.
3. **Secondary View — Targeted Viva & Evaluation Rubric:**
   - **CS Pillar Filter Tabs:** `All` | `DBMS` | `OS` | `Computer Networks` | `DSA` | `Cross-Pillar` | `Domain Tech` | `Authorship Trap` (with count badges).
   - **Expandable Rubric Cards:**
     - **Header:** CS Pillar tag, difficulty badge, Critic Quality Score badge (e.g., `9/10`), Question prompt, and clickable **Report Anchor** chip (`Page 12 • Sec 4.1 • Fig 3`).
     - **Expanded Body:** **Ideal Answer**, **Student Red-Flag Answer**, and **Follow-Up Trap**.
4. **One-Click Printable Viva Sheet View:**
   - Dedicated `@media print` stylesheet and toggleable print preview that strips sidebar, top bar, and interactive chrome—formatting the project summary, questions, report anchors, and compact grading checkboxes onto clean A4/Letter pages for physical or PDF use during live viva exams.
