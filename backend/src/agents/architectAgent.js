import { callStructuredLLM } from "../config/llmGateway.js";
import { BlueprintSchema } from "./schemas.js";

function buildCompactPageIndex(pagesIndex) {
  return Object.entries(pagesIndex || {})
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([page, text]) => {
      const snippet = (text || "").replace(/\s+/g, " ").slice(0, 350);
      return `[PAGE ${page}] ${snippet}`;
    })
    .join("\n");
}

/**
 * Node 1: Architect Agent
 * Uses native multimodal PDF inspection + page-indexed text ([PAGE X])
 * to extract a strictly factual, citation-grounded System Blueprint.
 */
export async function architectNode(state) {
  const systemPrompt = `You are Agent 1 (Chief Systems Architect) in an autonomous Computer Science project auditing system.
Inspect BOTH the attached PDF document (including architecture diagrams, ER schemas, flowcharts, and evaluation plots) AND the page-indexed text markers [PAGE X] to extract a rigorous System Blueprint JSON.

Strict Requirements:
- domainArchetype MUST be one of: "AI_ML_LLM", "FULLSTACK_WEB_MOBILE", "CYBERSECURITY", "SYSTEMS_IOT".
- Extract 3 to 5 adaptive architecturalLayers dynamically reflecting the project's ACTUAL pipeline/modules (e.g., for ML: "Data Ingestion & Scraper", "Feature & Sentiment Engine", "ML Inference Core", "UI / Dashboard"; never force rigid Frontend/Backend boxes onto ML/IoT/CLI projects).
- Every architecturalLayer MUST ground its pageCitation in [PAGE X], map concrete csPillarsInvolved (pillar strictly in ["DSA", "DBMS", "OS", "Computer Networks", "Security"]) with specificConcept and 1-sentence briefHow, AND decompose into 2 to 4 concrete subComponents (micro-workflows, internal modules, or inter-agent/inter-service communication steps with stepId like "1.1", "1.2", workflowDetail, techUsed[], csMechanic, and pageCitation).
- Extract concrete parameters, hyperparameters, thresholds, schemas, or mathematical formulas in extractedParametersOrFormulas.
- Every item in explicitClaims MUST include an exact pageCitation (e.g., "Page 12, Section 3.2, Figure 4").
- Identify concrete academicGaps (missing baselines, lack of ablation studies, unverified latency/accuracy claims, dataset leakage risks, or missing threat models).

Return ONLY valid JSON matching:
{
  "title": "...",
  "domainArchetype": "AI_ML_LLM",
  "problemStatement": "...",
  "techStack": ["..."],
  "architectureFlow": "Stage 1 -> Stage 2 -> Stage 3",
  "architecturalLayers": [
    {
      "layerName": "...",
      "roleSummary": "...",
      "pageCitation": "Page X, Section Y",
      "technologies": ["..."],
      "csPillarsInvolved": [
        { "pillar": "DSA|DBMS|OS|Computer Networks|Security", "specificConcept": "...", "briefHow": "..." }
      ],
      "subComponents": [
        {
          "stepId": "1.1",
          "name": "Micro-workflow or module name",
          "workflowDetail": "How data flows, communicates, or transforms inside this micro-step",
          "techUsed": ["exact function, file, model, or library"],
          "csMechanic": "CS fundamental applied here",
          "pageCitation": "Page X, Section Y"
        }
      ],
      "keyBottleneck": "..."
    }
  ],
  "extractedParametersOrFormulas": ["..."],
  "explicitClaims": [{ "claim": "...", "pageCitation": "Page X" }],
  "academicGaps": ["..."]
}`;

  const compactIndex = buildCompactPageIndex(state.pagesIndex);
  const userPrompt = `Analyze this ${state.pageCount}-page CS project report and produce the System Blueprint JSON.

Page-Indexed Outline:
${compactIndex}`;

  const result = await callStructuredLLM({
    role: "ARCHITECT",
    systemPrompt,
    userPrompt,
    pdfBase64: state.pdfBase64,
    zodSchema: BlueprintSchema,
    claudeApiKey: state.claudeApiKey,
  });

  return {
    blueprint: result.data,
    executionLogs: [
      {
        agent_name: "Agent 1: Architect",
        provider_used: result.providerUsed,
        action_summary: `Extracted blueprint for "${result.data.title}" (${result.data.domainArchetype}) with ${result.data.explicitClaims.length} cited claims and ${result.data.academicGaps.length} academic gaps.`,
        duration_ms: result.durationMs,
      },
    ],
  };
}
