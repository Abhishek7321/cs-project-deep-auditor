import crypto from "node:crypto";
import { createRequire } from "node:module";
import multer from "multer";

const require = createRequire(import.meta.url);
// Import internal parser directly to bypass pdf-parse's index.js self-test in ESM
const pdfParse = require("pdf-parse/lib/pdf-parse.js");

const MAX_PDF_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB
const DIAGRAM_HEAVY_TEXT_THRESHOLD = 120;

/**
 * In-memory multer upload middleware (never writes PDFs to local disk).
 */
export const uploadPdfMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_PDF_SIZE_BYTES,
  },
  fileFilter: (_req, file, cb) => {
    const isPdfMime = file.mimetype === "application/pdf";
    const isPdfExt = file.originalname?.toLowerCase().endsWith(".pdf");
    if (isPdfMime || isPdfExt) {
      cb(null, true);
    } else {
      cb(new Error("Only PDF files are accepted."));
    }
  },
});

/**
 * Compute SHA-256 hash, extract page-indexed text, detect diagram-heavy pages,
 * and prepare base64 payload for multimodal diagram inspection.
 *
 * @param {Buffer} buffer - In-memory PDF file buffer
 * @returns {Promise<{
 *   fileHash: string,
 *   pageCount: number,
 *   pagesIndex: Record<string, string>,
 *   diagramHeavyPages: number[],
 *   pdfBase64: string
 * }>}
 */
export async function extractPdfData(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error("Empty or invalid PDF buffer.");
  }

  const fileHash = crypto.createHash("sha256").update(buffer).digest("hex");
  const pagesIndex = {};
  let pageCounter = 0;

  const parsed = await pdfParse(buffer, {
    pagerender: async (pageData) => {
      pageCounter += 1;
      const currentPage = pageCounter;
      const textContent = await pageData.getTextContent({
        normalizeWhitespace: false,
        disableCombineTextItems: false,
      });

      let lastY;
      let pageText = "";
      for (const item of textContent.items) {
        if (lastY === item.transform[5] || lastY === undefined) {
          pageText += item.str;
        } else {
          pageText += `\n${item.str}`;
        }
        lastY = item.transform[5];
      }

      pagesIndex[String(currentPage)] = pageText.trim();
      return pageText;
    },
  });

  const pageCount = parsed.numpages || pageCounter;
  const diagramHeavyPages = [];

  for (let page = 1; page <= pageCount; page += 1) {
    const text = pagesIndex[String(page)] ?? "";
    if (!pagesIndex[String(page)]) {
      pagesIndex[String(page)] = "";
    }
    if (text.length < DIAGRAM_HEAVY_TEXT_THRESHOLD) {
      diagramHeavyPages.push(page);
    }
  }

  return {
    fileHash,
    pageCount,
    pagesIndex,
    diagramHeavyPages,
    pdfBase64: buffer.toString("base64"),
  };
}
