import { callStructuredLLM } from "../config/llmGateway.js";
import {
  InquisitorOutputSchema,
  InquisitorRevisionSchema,
} from "./schemas.js";

/**
 * Node 3: Professor Inquisitor Agent
 * Synthesizes 12 high-rigor questions tailored to VIVA or ARCHITECTURE mode.
 * Supports targeted partial regeneration when Critic feedback rejects specific IDs.
 */
export async function inquisitorNode(state) {
  const isRevision =
    Boolean(state.critique) &&
    !state.critique.approved &&
    Array.isArray(state.critique.rejectedQuestions) &&
    state.critique.rejectedQuestions.length > 0;

  const modeDirective =
    state.mode === "ARCHITECTURE"
      ? "ARCHITECTURE REVIEW MODE: Focus on production bottlenecks, failure modes, scaling limits, and remediation trade-offs."
      : "ACADEMIC VIVA MODE: Focus on oral defense rigor, proving true authorship, exposing copy-paste gaps, and probing parameter/diagram choices.";

  if (isRevision) {
    const rejectedIds = new Set(
      state.critique.rejectedQuestions.map((r) => r.id)
    );
    const preservedQuestions = (state.questions || []).filter(
      (q) => !rejectedIds.has(q.id)
    );

    const systemPrompt = `You are Agent 3 (CS Professor Inquisitor).
The Adversarial Critic rejected ${state.critique.rejectedQuestions.length} question(s).
Rewrite ONLY the rejected question IDs below, fixing every grounding or depth issue cited by the Critic.
Keep the exact same IDs (${[...rejectedIds].join(", ")}).

Strict Rules:
- NEVER ask generic textbook questions (e.g., "What is normalization?", "What is React?").
- Anchor your questions directly in the mechanismsUsed, bottlenecksAndRisks, and whereUsed findings from the 5 CS Pillar X-Rays (domainAnalyses) so each question serves as an actionable interrogation companion to the X-Ray breakdown.
- Surgical Page Citation Grounding: reportAnchor MUST cite the exact Page Number and Section/Figure where the SPECIFIC library, module, or formula being asked about actually appears (e.g., never cite a VADER section when asking about yfinance or database logic).
- Maintain balanced coverage across DBMS, OS, Computer Networks, DSA (at least 1 "DSA" question probing time/space complexity or data structures in the pipeline), Cross-Pillar, Domain Tech, and Authorship Trap (at least 2 "Authorship Trap" questions challenging exact values from extractedParametersOrFormulas).
- ${modeDirective}
- Return ONLY valid JSON matching this exact structure:
{ "questions": [ { "id": "Q1", "csPillar": "DBMS|OS|Computer Networks|DSA|Cross-Pillar|Domain Tech|Authorship Trap", "difficulty": "Core CS|Deep Architecture|Failure Scenario", "question": "...", "reportAnchor": "Page X, Section Y", "idealAnswer": "...", "redFlagAnswer": "...", "followUpTrap": "..." } ] }`;

    const userPrompt = `Rejected Questions & Critic Feedback:
${JSON.stringify(state.critique.rejectedQuestions)}

Original Rejected Items:
${JSON.stringify((state.questions || []).filter((q) => rejectedIds.has(q.id)))}

System Blueprint & Domain Analyses:
${JSON.stringify({
  blueprint: state.blueprint,
  domainAnalyses: state.domainAnalyses,
})}`;

    const result = await callStructuredLLM({
      role: "INQUISITOR",
      systemPrompt,
      userPrompt,
      zodSchema: InquisitorRevisionSchema,
      claudeApiKey: state.claudeApiKey,
    });

    const merged = [...preservedQuestions, ...result.data.questions];

    return {
      questions: merged,
      iterations: (state.iterations ?? 0) + 1,
      executionLogs: [
        {
          agent_name: "Agent 3: Professor Inquisitor",
          provider_used: result.providerUsed,
          action_summary: `Targeted regeneration (iteration ${(state.iterations ?? 0) + 1}): rewrote ${result.data.questions.length} rejected question(s), preserved ${preservedQuestions.length} approved.`,
          duration_ms: result.durationMs,
        },
      ],
    };
  }

  // Initial synthesis of 10-12 questions
  const systemPrompt = `You are Agent 3 (CS Professor Inquisitor).
Synthesize 10 to 12 high-rigor evaluation questions from the System Blueprint and 3 Domain Analyses.

Mandatory Distribution (10–12 total, balanced across all pillars):
- At least 3 Single-Pillar CS questions across "DBMS", "OS", "Computer Networks", and "DSA" — MUST include at least 1 question tagged "DSA" probing time/space complexity or data structures used in the project's pipeline.
- At least 2 Cross-Pillar intersection questions (combining 2+ CS domains): csPillar = "Cross-Pillar"
- At least 2 Domain-Specific technical questions: csPillar = "Domain Tech"
- At least 2 Authorship / Ablation Trap questions: csPillar = "Authorship Trap" — challenging exact hyperparameters, formulas, or architectural choices from extractedParametersOrFormulas to verify whether the student actually engineered the project.

Strict Anti-Textbook & Surgical Citation Rules:
- NEVER ask generic textbook definitions ("What is 3NF?", "What is React?", "Explain TCP vs UDP").
- Ground every question in the concrete mechanismsUsed, bottlenecksAndRisks, and whereUsed findings from the 5 CS Pillar X-Rays (domainAnalyses) so the rubric directly interrogates the architectural X-Ray.
- Surgical Page Citation Grounding: every reportAnchor MUST cite the exact Page Number and Section/Figure where the SPECIFIC library, module, or formula being asked about actually appears in the report (e.g., never cite a VADER section when asking about yfinance or database logic).
- Every question MUST have a unique id ("Q1" through "Q12"), difficulty in ["Core CS", "Deep Architecture", "Failure Scenario"], reportAnchor, idealAnswer, redFlagAnswer, and followUpTrap.
- ${modeDirective}
- Return ONLY valid JSON matching this exact structure:
{ "questions": [ { "id": "Q1", "csPillar": "DBMS|OS|Computer Networks|DSA|Cross-Pillar|Domain Tech|Authorship Trap", "difficulty": "Core CS|Deep Architecture|Failure Scenario", "question": "...", "reportAnchor": "Page X, Section Y", "idealAnswer": "...", "redFlagAnswer": "...", "followUpTrap": "..." } ] }`;

  const userPrompt = `Generate 10 to 12 evaluation rubric questions from this audit context:
${JSON.stringify({
  blueprint: state.blueprint,
  domainAnalyses: state.domainAnalyses,
})}`;

  const result = await callStructuredLLM({
    role: "INQUISITOR",
    systemPrompt,
    userPrompt,
    zodSchema: InquisitorOutputSchema,
    claudeApiKey: state.claudeApiKey,
  });

  return {
    questions: result.data.questions,
    executionLogs: [
      {
        agent_name: "Agent 3: Professor Inquisitor",
        provider_used: result.providerUsed,
        action_summary: `Synthesized ${result.data.questions.length} questions (${state.mode} mode) across single-pillar, cross-pillar, domain, and authorship traps.`,
        duration_ms: result.durationMs,
      },
    ],
  };
}
