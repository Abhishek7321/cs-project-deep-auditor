import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import { pool } from "../config/db.js";
import { architectNode } from "./architectAgent.js";
import { criticNode } from "./criticAgent.js";
import { parallelAnalystsNode } from "./domainAnalysts.js";
import { inquisitorNode } from "./inquisitorAgent.js";

const concatLogsReducer = (prev, next) => {
  const left = Array.isArray(prev) ? prev : [];
  const right = Array.isArray(next) ? next : [next];
  return [...left, ...right];
};

export const AuditGraphState = Annotation.Root({
  fileHash: Annotation({ reducer: (_p, n) => n, default: () => "" }),
  mode: Annotation({ reducer: (_p, n) => n, default: () => "VIVA" }),
  claudeApiKey: Annotation({ reducer: (_p, n) => n, default: () => "" }),
  pageCount: Annotation({ reducer: (_p, n) => n, default: () => 0 }),
  pagesIndex: Annotation({ reducer: (_p, n) => n, default: () => ({}) }),
  fullFormattedText: Annotation({ reducer: (_p, n) => n, default: () => "" }),
  pdfBase64: Annotation({ reducer: (_p, n) => n, default: () => "" }),

  blueprint: Annotation({ reducer: (_p, n) => n, default: () => null }),
  domainAnalyses: Annotation({ reducer: (_p, n) => n, default: () => [] }),
  realityAudit: Annotation({ reducer: (_p, n) => n, default: () => [] }),
  questions: Annotation({ reducer: (_p, n) => n, default: () => [] }),
  critique: Annotation({ reducer: (_p, n) => n, default: () => null }),
  iterations: Annotation({ reducer: (_p, n) => n, default: () => 0 }),
  executionLogs: Annotation({ reducer: concatLogsReducer, default: () => [] }),
  projectId: Annotation({ reducer: (_p, n) => n, default: () => null }),
});

function routeAfterCritic(state) {
  if (!state.critique?.approved && (state.iterations ?? 0) < 2) {
    return "inquisitorNode";
  }
  return "persistToNeonNode";
}

/**
 * Node 5: Persist Audit Results to Neon Serverless PostgreSQL
 * Saves projects, agent_logs, and generated_questions inside a single transaction.
 */
async function persistToNeonNode(state) {
  const client = await pool.connect();
  const start = Date.now();

  try {
    await client.query("BEGIN");

    const academicCritiquePayload = {
      academicGaps: state.blueprint.academicGaps || [],
      realityAudit: state.realityAudit || [],
      criticAudit: state.critique || null,
      mode: state.mode,
    };

    const projectInsert = await client.query(
      `INSERT INTO projects (
        file_hash, title, domain_archetype, page_count,
        pages_index, blueprint, domain_analysis, academic_critique
      )
      VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, $8::jsonb)
      ON CONFLICT (file_hash) DO UPDATE SET
        title = EXCLUDED.title,
        domain_archetype = EXCLUDED.domain_archetype,
        page_count = EXCLUDED.page_count,
        pages_index = EXCLUDED.pages_index,
        blueprint = EXCLUDED.blueprint,
        domain_analysis = EXCLUDED.domain_analysis,
        academic_critique = EXCLUDED.academic_critique,
        created_at = NOW()
      RETURNING id`,
      [
        state.fileHash,
        state.blueprint.title,
        state.blueprint.domainArchetype,
        state.pageCount,
        JSON.stringify(state.pagesIndex),
        JSON.stringify(state.blueprint),
        JSON.stringify(state.domainAnalyses),
        JSON.stringify(academicCritiquePayload),
      ]
    );

    const projectId = projectInsert.rows[0].id;

    // Clear previous child rows if this was a forceRefresh re-audit
    await client.query("DELETE FROM agent_logs WHERE project_id = $1", [
      projectId,
    ]);
    await client.query("DELETE FROM generated_questions WHERE project_id = $1", [
      projectId,
    ]);

    const persistLog = {
      agent_name: "Node 5: Neon Persistence",
      provider_used: "neon:postgres",
      action_summary: `Persisted project "${state.blueprint.title}" with ${(state.questions || []).length} rubric questions.`,
      duration_ms: Date.now() - start,
    };

    const allLogs = [...(state.executionLogs || []), persistLog];
    for (const log of allLogs) {
      await client.query(
        `INSERT INTO agent_logs (project_id, agent_name, provider_used, action_summary, duration_ms)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          projectId,
          log.agent_name,
          log.provider_used,
          log.action_summary,
          log.duration_ms ?? 0,
        ]
      );
    }

    for (const q of state.questions || []) {
      await client.query(
        `INSERT INTO generated_questions (
          project_id, cs_pillar, difficulty, question,
          report_anchor, ideal_answer, red_flag_answer, follow_up_trap, critic_score
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          projectId,
          q.csPillar,
          q.difficulty,
          q.question,
          q.reportAnchor,
          q.idealAnswer,
          q.redFlagAnswer,
          q.followUpTrap,
          q.criticScore ?? 8,
        ]
      );
    }

    await client.query("COMMIT");

    return {
      projectId,
      executionLogs: [persistLog],
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

const workflow = new StateGraph(AuditGraphState)
  .addNode("architectNode", architectNode)
  .addNode("parallelAnalystsNode", parallelAnalystsNode)
  .addNode("inquisitorNode", inquisitorNode)
  .addNode("criticNode", criticNode)
  .addNode("persistToNeonNode", persistToNeonNode)
  .addEdge(START, "architectNode")
  .addEdge("architectNode", "parallelAnalystsNode")
  .addEdge("parallelAnalystsNode", "inquisitorNode")
  .addEdge("inquisitorNode", "criticNode")
  .addConditionalEdges("criticNode", routeAfterCritic, {
    inquisitorNode: "inquisitorNode",
    persistToNeonNode: "persistToNeonNode",
  })
  .addEdge("persistToNeonNode", END);

export const auditGraph = workflow.compile();
