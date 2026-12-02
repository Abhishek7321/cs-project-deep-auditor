import { callStructuredLLM } from "../config/llmGateway.js";
import { CriticAuditSchema } from "./schemas.js";

/**
 * Extract referenced page numbers from reportAnchor strings and fetch
 * Page ± 1 excerpts from state.pagesIndex for deterministic pre-checking
 * and handling sections that span page breaks.
 */
function buildCitedPagesContext(questions, pagesIndex) {
  const safePagesIndex =
    pagesIndex && typeof pagesIndex === "object" ? pagesIndex : {};
  const excerpts = {};
  const deterministicPreCheck = [];

  for (const q of questions || []) {
    const anchor = typeof q?.reportAnchor === "string" ? q.reportAnchor : "";
    const matches = Array.from(anchor.matchAll(/(?:page|pg|p\.?)\s*(\d+)/gi));
    const pageNums = matches
      .map((m) => Number(m[1]))
      .filter((n) => Number.isInteger(n) && n > 0);

    let anyPageExists = false;
    let combinedText = "";

    for (const num of pageNums) {
      for (const offset of [-1, 0, 1]) {
        const target = String(num + offset);
        const text = safePagesIndex[target] ?? safePagesIndex[num + offset];
        if (typeof text === "string" && text.length > 0) {
          anyPageExists = true;
          combinedText += ` ${text}`;
          if (!excerpts[target]) {
            excerpts[target] = text.slice(0, offset === 0 ? 1200 : 600);
          }
        }
      }
    }

    const keywords = (typeof q?.question === "string" ? q.question : "")
      .split(/[^a-zA-Z0-9_]+/)
      .filter((w) => w.length >= 4)
      .slice(0, 8);
    const lowerCombined = combinedText.toLowerCase();
    const matchedKeywords = keywords.filter((kw) =>
      lowerCombined.includes(kw.toLowerCase())
    );

    deterministicPreCheck.push({
      id: q?.id || "unknown",
      citedPages: pageNums,
      anyPageExistsInWindow: anyPageExists,
      matchedKeywordsCount: matchedKeywords.length,
    });
  }

  return { excerpts, deterministicPreCheck };
}

/**
 * Node 4: Adversarial Critic Agent
 * Cross-checks generated questions against both the blueprint and actual
 * pagesIndex (Page ± 1 window) excerpts to reject generic textbook questions
 * or ungrounded citations.
 */
export async function criticNode(state) {
  const questions = state.questions || [];
  const { excerpts: citedPagesContext, deterministicPreCheck } =
    buildCitedPagesContext(questions, state.pagesIndex);

  const systemPrompt = `You are Agent 4 (Adversarial Grounding & Depth Auditor).
Audit every generated question against BOTH the System Blueprint and the actual PDF page excerpts in citedPagesContext (which includes Page ± 1 windows for sections spanning page breaks).

Reject a question (add to rejectedQuestions) if ANY of the following holds:
1. It is a generic textbook question (e.g., asking for definitions of normalization, React, TCP, overfitting) rather than probing project-specific architecture, trade-offs, failure modes, or parameters.
2. Surgical Citation Check FAILED: Its reportAnchor lacks a specific Page Number, OR when you check that page AND its adjacent Page ± 1 window inside citedPagesContext, none of them mention the specific library, module, formula, or concept asked about in the question. In this case, you MUST set missingPageVerification: true and reject that question ID for rewrite. (If the concept appears on Page X-1 or Page X+1 due to a page break, accept it as valid.)
3. Its idealAnswer, redFlagAnswer, or followUpTrap is superficial or vague.

Set approved: true ONLY if overallScore >= 8 AND rejectedQuestions is empty.
Return ONLY valid JSON matching this exact structure:
{ "approved": true, "overallScore": 8.5, "rejectedQuestions": [ { "id": "Q1", "reason": "...", "missingPageVerification": false } ] }`;

  const userPrompt = `Audit these ${questions.length} questions:
${JSON.stringify(questions)}

Deterministic Page ± 1 Pre-Check Summary:
${JSON.stringify(deterministicPreCheck)}

Cited Page Excerpts from PDF (pagesIndex with Page ± 1 window):
${JSON.stringify(citedPagesContext)}

System Blueprint & CS Pillar X-Ray Summary:
${JSON.stringify({
  title: state.blueprint?.title || "Untitled Project",
  domainArchetype: state.blueprint?.domainArchetype || "Unknown",
  explicitClaims: state.blueprint?.explicitClaims || [],
  xRayPillars: (state.domainAnalyses || []).map((p) => ({
    pillar: p.pillar,
    whereUsed: p.whereUsed,
  })),
})}`;

  const result = await callStructuredLLM({
    role: "CRITIC",
    systemPrompt,
    userPrompt,
    zodSchema: CriticAuditSchema,
    claudeApiKey: state.claudeApiKey,
  });

  const rejectedIds = new Set(
    result.data.rejectedQuestions.map((r) => r.id)
  );
  const approvedFlag =
    result.data.approved &&
    result.data.overallScore >= 8 &&
    rejectedIds.size === 0;

  const scoredQuestions = questions.map((q) => ({
    ...q,
    criticScore: rejectedIds.has(q.id)
      ? Math.min(6, Math.round(result.data.overallScore))
      : Math.max(8, Math.round(result.data.overallScore)),
  }));

  return {
    critique: {
      ...result.data,
      approved: approvedFlag,
    },
    questions: scoredQuestions,
    executionLogs: [
      {
        agent_name: "Agent 4: Adversarial Critic",
        provider_used: result.providerUsed,
        action_summary: `Score ${result.data.overallScore}/10 — ${approvedFlag ? "APPROVED" : `REJECTED ${rejectedIds.size} question(s)`}.`,
        duration_ms: result.durationMs,
      },
    ],
  };
}
