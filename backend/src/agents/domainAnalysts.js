import { callStructuredLLM } from "../config/llmGateway.js";
import {
  DomainAnalysisSchema,
  DualPillarAnalysisSchema,
  RealityAuditSchema,
} from "./schemas.js";

const PILLAR_JSON_SHAPE = `{
  "pillar": "<exact pillar name>",
  "whereUsed": "Exact project module/pipeline stage + Page/Section citation",
  "mechanismsUsed": [
    {
      "conceptOrStructure": "Specific structure/protocol/mechanism (e.g., Sliding Window / B-Tree Index / GIL / TCP Keep-Alive)",
      "howItWorksHere": "Concrete explanation referencing actual libraries, variables, data flows, or parameters from the blueprint, with time/space complexity or system behavior"
    }
  ],
  "bottlenecksAndRisks": ["Concrete failure modes, contention, or scaling bottlenecks"],
  "architecturalImprovements": ["Specific engineering upgrades the professor can recommend"]
}`;

/**
 * Node 2: Parallel CS Fundamentals X-Ray Analysts (Fan-Out)
 * Executes 3 concurrent specialist calls over the compact JSON blueprint
 * to produce 5 explicit, dedicated CS Pillar X-Ray sections:
 * 1. DSA (Data Structures & Algorithms)
 * 2. DBMS (Data Modeling, Storage & Pipelines)
 * 3. OS (Processes, Threads, Concurrency & Memory)
 * 4. Computer Networks (Protocols, I/O, Latency & APIs)
 * 5. Domain & Security Architecture
 */
export async function parallelAnalystsNode(state) {
  const blueprintJson = JSON.stringify(state.blueprint);
  const archetype = state.blueprint.domainArchetype;

  const [res2A, res2B, res2C, res2D] = await Promise.all([
    callStructuredLLM({
      role: "DOMAIN_ANALYST",
      systemPrompt: `You are Agent 2A (DSA & DBMS X-Ray Specialist).
Given the compact System Blueprint JSON, produce TWO distinct CS Pillar X-Ray objects:
1. "DSA (Data Structures & Algorithms)" — arrays/tensors, hash maps, trees/graphs, sliding windows, sorting/searching, caching, time & space complexity in this project.
2. "DBMS (Data Modeling, Storage & Pipelines)" — schema/tables/files, indexing, transactions/locking, data ingestion pipelines, or ML dataset split/leakage.

Rules:
- Every "howItWorksHere" MUST reference actual libraries, modules, variables, data flows, or parameters from the blueprint (NO generic textbook definitions).
- Every "whereUsed" MUST cite an exact project module/stage + Page/Section citation.
- Return ONLY valid JSON: { "pillars": [ <DSA object>, <DBMS object> ] } where each object matches:
${PILLAR_JSON_SHAPE}`,
      userPrompt: `Produce the DSA and DBMS X-Ray objects for this System Blueprint:\n${blueprintJson}`,
      zodSchema: DualPillarAnalysisSchema,
      claudeApiKey: state.claudeApiKey,
    }),

    callStructuredLLM({
      role: "DOMAIN_ANALYST",
      systemPrompt: `You are Agent 2B (OS & Computer Networks X-Ray Specialist).
Given the compact System Blueprint JSON, produce TWO distinct CS Pillar X-Ray objects:
1. "OS (Processes, Threads, Concurrency & Memory)" — processes/threads, Python GIL / Node event loop, memory/VRAM allocation, GPU/CPU scheduling, file/disk I/O blocking.
2. "Computer Networks (Protocols, I/O, Latency & APIs)" — HTTP/REST/WebSockets/gRPC/MQTT, TLS/auth handshakes, API rate limits, tail latency, payload serialization, retry/timeout handling.

Rules:
- Every "howItWorksHere" MUST reference actual libraries, modules, variables, data flows, or parameters from the blueprint (NO generic textbook definitions).
- Every "whereUsed" MUST cite an exact project module/stage + Page/Section citation.
- Return ONLY valid JSON: { "pillars": [ <OS object>, <Computer Networks object> ] } where each object matches:
${PILLAR_JSON_SHAPE}`,
      userPrompt: `Produce the OS and Computer Networks X-Ray objects for this System Blueprint:\n${blueprintJson}`,
      zodSchema: DualPillarAnalysisSchema,
      claudeApiKey: state.claudeApiKey,
    }),

    callStructuredLLM({
      role: "DOMAIN_ANALYST",
      systemPrompt: `You are Agent 2C (Domain & Security Architecture X-Ray Specialist) for domainArchetype = "${archetype}".
Given the compact System Blueprint JSON, produce ONE CS Pillar X-Ray object for:
"Domain & Security Architecture" — domain-specific internals (e.g., ML training/eval/inference, RAG chunking, or web/IoT architecture) AND security posture (authentication, secrets, input validation, threat model, cryptographic primitives, prompt/SQL injection).

Rules:
- Every "howItWorksHere" MUST reference actual libraries, modules, variables, data flows, or parameters from the blueprint (NO generic textbook definitions).
- Every "whereUsed" MUST cite an exact project module/stage + Page/Section citation.
- Return ONLY valid JSON matching:
${PILLAR_JSON_SHAPE}`,
      userPrompt: `Produce the Domain & Security Architecture X-Ray object for this System Blueprint:\n${blueprintJson}`,
      zodSchema: DomainAnalysisSchema,
      claudeApiKey: state.claudeApiKey,
    }),

    callStructuredLLM({
      role: "DOMAIN_ANALYST",
      systemPrompt: `You are Agent 2D (Buzzword vs. Engineering Reality Auditor — Red-Team Specialist).
Compare the report's explicitClaims and problemStatement against its ACTUAL techStack, architectureFlow, architecturalLayers, and extractedParametersOrFormulas.
Detect 2 to 5 concrete Claim-vs-Implementation Gaps (e.g., claiming "real-time scalability" while using synchronous requests + single-threaded Streamlit without caching, or claiming high accuracy without cross-validation/leakage controls).

Return ONLY valid JSON:
{
  "realityAudit": [
    {
      "claimedFeature": "Exact buzzword or performance claim from the report",
      "actualImplementation": "What the tech stack and architecture actually do (or omit)",
      "severity": "High|Medium",
      "professorProbe": "Sharp 1-sentence oral defense question exposing this gap"
    }
  ]
}`,
      userPrompt: `Red-team the claims vs. implementation in this System Blueprint:\n${blueprintJson}`,
      zodSchema: RealityAuditSchema,
      claudeApiKey: state.claudeApiKey,
    }),
  ]);

  const fivePillars = [
    ...res2A.data.pillars,
    ...res2B.data.pillars,
    res2C.data,
  ];

  return {
    domainAnalyses: fivePillars,
    realityAudit: res2D.data.realityAudit,
    executionLogs: [
      {
        agent_name: "Agent 2A: DSA & DBMS X-Ray Specialist",
        provider_used: res2A.providerUsed,
        action_summary: `Mapped DSA (${res2A.data.pillars[0].mechanismsUsed.length} mechanisms) and DBMS (${res2A.data.pillars[1].mechanismsUsed.length} mechanisms).`,
        duration_ms: res2A.durationMs,
      },
      {
        agent_name: "Agent 2B: OS & Networks X-Ray Specialist",
        provider_used: res2B.providerUsed,
        action_summary: `Mapped OS (${res2B.data.pillars[0].mechanismsUsed.length} mechanisms) and Computer Networks (${res2B.data.pillars[1].mechanismsUsed.length} mechanisms).`,
        duration_ms: res2B.durationMs,
      },
      {
        agent_name: "Agent 2C: Domain & Security X-Ray Specialist",
        provider_used: res2C.providerUsed,
        action_summary: `Mapped Domain & Security Architecture (${res2C.data.mechanismsUsed.length} mechanisms, ${res2C.data.bottlenecksAndRisks.length} risks).`,
        duration_ms: res2C.durationMs,
      },
      {
        agent_name: "Agent 2D: Buzzword vs. Reality Auditor",
        provider_used: res2D.providerUsed,
        action_summary: `Detected ${res2D.data.realityAudit.length} claim-vs-implementation gap(s).`,
        duration_ms: res2D.durationMs,
      },
    ],
  };
}
