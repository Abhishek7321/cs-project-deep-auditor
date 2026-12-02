import { useMemo } from "react";
import { ChevronLeft, ChevronRight, FileText, MapPin, X } from "lucide-react";

const STOPWORDS = new Set([
  "that", "this", "with", "from", "have", "your", "what", "when", "where",
  "which", "their", "there", "these", "those", "about", "would", "could",
  "should", "using", "used", "into", "under", "over", "between", "system",
  "project", "report", "page", "section", "figure", "explain", "describe",
]);

function extractHighlightTokens(text) {
  if (!text) return [];
  const raw = text
    .split(/[^a-zA-Z0-9_.-]+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w.toLowerCase()));
  return [...new Set(raw)].slice(0, 12);
}

function HighlightedText({ text, tokens }) {
  if (!text) {
    return (
      <p className="italic text-slate-400">
        No extracted text available for this page (it may be a diagram-only or blank page).
      </p>
    );
  }
  if (!tokens.length) {
    return <span className="whitespace-pre-wrap">{text}</span>;
  }

  const escaped = tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const regex = new RegExp(`(${escaped.join("|")})`, "gi");
  const parts = text.split(regex);

  return (
    <span className="whitespace-pre-wrap">
      {parts.map((part, idx) => {
        const isMatch = tokens.some(
          (t) => t.toLowerCase() === part.toLowerCase()
        );
        return isMatch ? (
          <mark
            key={idx}
            className="rounded bg-amber-200 px-0.5 font-semibold text-slate-900"
          >
            {part}
          </mark>
        ) : (
          <span key={idx}>{part}</span>
        );
      })}
    </span>
  );
}

export default function SourcePageDrawer({
  isOpen,
  onClose,
  pageNumber,
  onChangePage,
  pageCount,
  pagesIndex,
  anchorLabel,
  highlightText,
}) {
  const tokens = useMemo(
    () => extractHighlightTokens(highlightText),
    [highlightText]
  );

  if (!isOpen) return null;

  const safePage = Math.max(1, Math.min(pageCount || 1, pageNumber || 1));
  const pageText = pagesIndex?.[String(safePage)] ?? "";

  return (
    <div className="no-print fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[2px]">
      <div className="flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-blue-600" />
              <h3 className="text-sm font-bold text-slate-900">
                Verify Source Page Excerpt
              </h3>
            </div>
            {anchorLabel && (
              <div className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-[11px] text-blue-800">
                <MapPin className="h-3 w-3 shrink-0" />
                <span>{anchorLabel}</span>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Page Navigation Bar */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-5 py-2.5">
          <span className="font-mono text-xs font-semibold text-slate-700">
            [PAGE {safePage}] of {pageCount || "?"}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => onChangePage(safePage - 1)}
              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <button
              type="button"
              disabled={pageCount ? safePage >= pageCount : false}
              onClick={() => onChangePage(safePage + 1)}
              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Highlighted Keywords Summary */}
        {tokens.length > 0 && (
          <div className="border-b border-slate-100 px-5 py-2 text-[11px] text-slate-500">
            <span className="font-medium text-slate-600">Highlighted terms: </span>
            <span className="font-mono">{tokens.slice(0, 6).join(", ")}</span>
          </div>
        )}

        {/* Extracted Page Text */}
        <div className="flex-1 overflow-y-auto p-5 font-mono text-xs leading-relaxed text-slate-800">
          <HighlightedText text={pageText} tokens={tokens} />
        </div>
      </div>
    </div>
  );
}
