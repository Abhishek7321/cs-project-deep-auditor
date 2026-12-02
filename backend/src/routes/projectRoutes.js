import express from "express";
import { auditGraph } from "../agents/auditGraph.js";
import { query } from "../config/db.js";
import { extractPdfData, uploadPdfMiddleware } from "../services/pdfService.js";

const router = express.Router();

function sendSse(res, event, data) {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

function formatPagesText(pagesIndex) {
  return Object.entries(pagesIndex)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([page, text]) => `[PAGE ${page}]\n${text}`)
    .join("\n\n");
}

/**
 * GET /api/projects
 * List previously audited projects from Neon DB.
 */
router.get("/", async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT id, title, domain_archetype, page_count, created_at
       FROM projects
       ORDER BY created_at DESC`
    );
    res.json({ projects: result.rows });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/projects/:id
 * Fetch full audit details, domain analysis, questions, and agent logs.
 */
router.get("/:id", async (req, res, next) => {
  try {
    const { id } = req.params;
    const projectResult = await query(
      `SELECT id, file_hash, title, domain_archetype, page_count,
              pages_index, blueprint, domain_analysis, academic_critique, created_at
       FROM projects
       WHERE id = $1`,
      [id]
    );

    if (projectResult.rows.length === 0) {
      return res.status(404).json({ error: "Project audit not found." });
    }

    const [questionsResult, logsResult] = await Promise.all([
      query(
        `SELECT id, cs_pillar, difficulty, question, report_anchor,
                ideal_answer, red_flag_answer, follow_up_trap, critic_score
         FROM generated_questions
         WHERE project_id = $1`,
        [id]
      ),
      query(
        `SELECT id, agent_name, provider_used, action_summary, duration_ms, created_at
         FROM agent_logs
         WHERE project_id = $1
         ORDER BY created_at ASC`,
        [id]
      ),
    ]);

    res.json({
      project: projectResult.rows[0],
      generated_questions: questionsResult.rows,
      agent_logs: logsResult.rows,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /api/projects/:id
 * Delete an audited project from Neon DB (cascades to agent_logs & generated_questions).
 */
router.delete("/:id", async (req, res, next) => {
  try {
    const { id } = req.params;
    const result = await query(
      `DELETE FROM projects WHERE id = $1 RETURNING id`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Project audit not found." });
    }

    res.json({ deleted: true, id: result.rows[0].id });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/projects/analyze
 * Ingests a PDF in memory, checks SHA-256 deduplication cache in Neon,
 * and streams live LangGraph node updates via Server-Sent Events (SSE).
 */
router.post(
  "/analyze",
  uploadPdfMiddleware.fields([
    { name: "file", maxCount: 1 },
    { name: "pdf", maxCount: 1 },
  ]),
  async (req, res) => {
    const uploadedFile = req.files?.file?.[0] || req.files?.pdf?.[0];
    if (!uploadedFile) {
      return res.status(400).json({
        error: "No PDF file uploaded. Send multipart form-data with field 'file' or 'pdf'.",
      });
    }

    const mode =
      req.body?.mode?.toUpperCase() === "ARCHITECTURE" ? "ARCHITECTURE" : "VIVA";
    const forceRefresh =
      req.body?.forceRefresh === "true" || req.body?.forceRefresh === true;
    const claudeApiKey =
      req.headers["x-anthropic-key"] ||
      req.headers["x-claude-api-key"] ||
      req.body?.claudeApiKey ||
      "";

    // Configure SSE response
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    let clientClosed = false;
    res.on("close", () => {
      if (!res.writableEnded) {
        clientClosed = true;
      }
    });

    const heartbeat = setInterval(() => {
      if (!clientClosed) {
        res.write(": heartbeat\n\n");
      }
    }, 5000);

    try {
      sendSse(res, "status", {
        stage: "pdf_ingestion",
        message: "Computing SHA-256 hash and indexing PDF pages in memory...",
      });

      const pdfData = await extractPdfData(uploadedFile.buffer);

      // Mode-aware SHA-256 Deduplication Cache Lookup
      if (!forceRefresh) {
        const cached = await query(
          `SELECT id, title, domain_archetype, page_count
           FROM projects
           WHERE file_hash = $1 AND academic_critique->>'mode' = $2`,
          [pdfData.fileHash, mode]
        );

        if (cached.rows.length > 0) {
          const hit = cached.rows[0];
          sendSse(res, "cache_hit", {
            projectId: hit.id,
            fileHash: pdfData.fileHash,
            title: hit.title,
            domainArchetype: hit.domain_archetype,
            message: "SHA-256 cache hit — loaded existing audit from Neon DB.",
          });
          sendSse(res, "complete", {
            projectId: hit.id,
            cached: true,
          });
          return res.end();
        }
      }

      sendSse(res, "status", {
        stage: "langgraph_start",
        fileHash: pdfData.fileHash,
        pageCount: pdfData.pageCount,
        diagramHeavyPages: pdfData.diagramHeavyPages,
        message: `Starting multi-agent audit (${mode} mode, ${pdfData.pageCount} pages)...`,
      });

      const fullFormattedText = formatPagesText(pdfData.pagesIndex);

      const stream = await auditGraph.stream(
        {
          fileHash: pdfData.fileHash,
          mode,
          claudeApiKey: String(claudeApiKey || ""),
          pageCount: pdfData.pageCount,
          pagesIndex: pdfData.pagesIndex,
          fullFormattedText,
          pdfBase64: pdfData.pdfBase64,
        },
        { streamMode: "updates" }
      );

      let finalProjectId = null;

      try {
        for await (const chunk of stream) {
          if (clientClosed) break;

          for (const [nodeName, update] of Object.entries(chunk)) {
            if (update?.projectId) {
              finalProjectId = update.projectId;
            }

            sendSse(res, "node_update", {
              type: "node_update",
              node: nodeName,
              executionLogs: update?.executionLogs || [],
              blueprintTitle: update?.blueprint?.title || null,
              domainArchetype: update?.blueprint?.domainArchetype || null,
              critique: update?.critique || null,
              iterations: update?.iterations ?? null,
              projectId: update?.projectId || null,
            });
          }
        }
      } catch (err) {
        console.error("[Audit Pipeline Error]", err);
        if (!clientClosed) {
          res.write(
            `event: error\ndata: ${JSON.stringify({
              type: "error",
              message: err.message || "Pipeline execution failed",
            })}\n\n`
          );
          res.end();
        }
        return;
      }

      if (!clientClosed) {
        if (!finalProjectId) {
          res.write(
            `event: error\ndata: ${JSON.stringify({
              type: "error",
              message: "Pipeline finished without persisting project.",
            })}\n\n`
          );
          res.end();
          return;
        }
        sendSse(res, "complete", {
          type: "complete",
          projectId: finalProjectId,
          cached: false,
        });
        res.end();
      }
    } catch (error) {
      console.error("[Audit Pipeline Error]", error);
      if (!clientClosed) {
        res.write(
          `event: error\ndata: ${JSON.stringify({
            type: "error",
            message: error.message || "Audit pipeline failed.",
          })}\n\n`
        );
        res.end();
      }
    } finally {
      clearInterval(heartbeat);
    }
  }
);

export default router;
