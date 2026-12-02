import { useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileUp,
  Loader2,
  RefreshCw,
  Sparkles,
} from "lucide-react";

const PIPELINE_STEPS = [
  {
    key: "architectNode",
    label: "Lead Architect",
    description: "Multimodal PDF + diagram parsing into page-indexed System Blueprint",
  },
  {
    key: "parallelAnalystsNode",
    label: "Parallel CS Fundamentals Analysts",
    description: "Concurrent 5-Pillar X-Ray across DSA, DBMS, OS, Computer Networks & Domain/Security",
  },
  {
    key: "inquisitorNode",
    label: "Professor Inquisitor",
    description: "Synthesizing 10–12 surgical, anti-textbook rubric questions",
  },
  {
    key: "criticNode",
    label: "Adversarial Critic Reflection Loop",
    description: "Verifying page citations against PDF index & enforcing depth (>= 8/10)",
  },
  {
    key: "persistToNeonNode",
    label: "Neon DB Persistence",
    description: "Committing blueprint, 5-pillar X-Ray, rubric & logs to PostgreSQL",
  },
];

export default function UploadTimeline({
  mode,
  isAuditing,
  activeStage,
  failedStage,
  completedNodes,
  timelineEvents,
  errorMessage,
  onStartAudit,
}) {
  const fileInputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [forceRefresh, setForceRefresh] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const handleFilePick = (file) => {
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      return;
    }
    setSelectedFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    handleFilePick(file);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!selectedFile || isAuditing) return;
    onStartAudit({ file: selectedFile, forceRefresh });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-4">
      {/* Upload Card */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              New CS Project Report Audit
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              In-memory SHA-256 deduplication &amp; multimodal diagram inspection • Active Mode:{" "}
              <span className="font-mono font-semibold text-blue-600">{mode}</span>
            </p>
          </div>
          <Sparkles className="h-5 w-5 text-blue-600" />
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => !isAuditing && fileInputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
            isDragging
              ? "border-blue-500 bg-blue-50/70"
              : selectedFile
                ? "border-emerald-300 bg-emerald-50/40"
                : "border-slate-300 bg-slate-50/70 hover:border-slate-400 hover:bg-slate-50"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => handleFilePick(e.target.files?.[0])}
          />
          <FileUp
            className={`h-8 w-8 ${
              selectedFile ? "text-emerald-600" : "text-slate-400"
            }`}
          />
          {selectedFile ? (
            <div className="mt-3">
              <p className="text-sm font-semibold text-slate-900">
                {selectedFile.name}
              </p>
              <p className="mt-0.5 font-mono text-xs text-slate-500">
                {(selectedFile.size / 1024).toFixed(1)} KB • Ready for multi-agent audit
              </p>
            </div>
          ) : (
            <div className="mt-3">
              <p className="text-sm font-medium text-slate-700">
                Drop student project PDF here, or click to browse
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Supports up to 25 MB • Processed strictly in-memory (zero local disk storage)
              </p>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={forceRefresh}
              onChange={(e) => setForceRefresh(e.target.checked)}
              disabled={isAuditing}
              className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="inline-flex items-center gap-1">
              <RefreshCw className="h-3 w-3 text-slate-400" />
              Force Re-Analyze (Bypass SHA-256 Cache)
            </span>
          </label>

          <button
            type="submit"
            disabled={!selectedFile || isAuditing}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isAuditing ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Auditing Report...
              </>
            ) : (
              "Launch Multi-Agent Audit"
            )}
          </button>
        </div>
      </form>

      {errorMessage && (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <div>
            <p className="font-semibold">Audit Pipeline Error</p>
            <p className="mt-0.5">{errorMessage}</p>
          </div>
        </div>
      )}

      {/* Live SSE Agent Execution Timeline */}
      {(isAuditing || timelineEvents.length > 0) && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Live LangGraph Agent Execution Timeline
            </h3>
            {isAuditing && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 font-mono text-[11px] font-medium text-blue-700">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-blue-600" />
                Streaming SSE
              </span>
            )}
          </div>

          <div className="space-y-4">
            {PIPELINE_STEPS.map((step, index) => {
              const isDone = completedNodes.includes(step.key);
              const isFailed = failedStage === step.key;
              const isActive =
                isAuditing &&
                !isDone &&
                !isFailed &&
                (activeStage === step.key ||
                  (index === 0 && completedNodes.length === 0) ||
                  (index > 0 && completedNodes.includes(PIPELINE_STEPS[index - 1].key)));

              return (
                <div key={step.key} className="flex items-start gap-3">
                  <div className="mt-0.5">
                    {isFailed ? (
                      <AlertCircle className="h-5 w-5 text-red-600" />
                    ) : isDone ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    ) : isActive ? (
                      <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
                    ) : (
                      <div className="h-5 w-5 rounded-full border-2 border-slate-200 bg-slate-50" />
                    )}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <p
                        className={`text-xs font-semibold ${
                          isFailed
                            ? "text-red-700"
                            : isDone
                              ? "text-slate-900"
                              : isActive
                                ? "text-blue-700"
                                : "text-slate-400"
                        }`}
                      >
                        {step.label}
                      </p>
                      {isFailed && (
                        <span className="rounded border border-red-200 bg-red-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-red-700">
                          failed
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500">{step.description}</p>
                  </div>
                </div>
              );
            })}
          </div>

          {timelineEvents.length > 0 && (
            <div className="mt-5 border-t border-slate-100 pt-4">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Live Agent Event Stream
              </p>
              <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-slate-200">
                {timelineEvents.map((ev, idx) => (
                  <div
                    key={idx}
                    className={`leading-relaxed ${
                      ev.label === "ERROR" ? "text-red-400" : ""
                    }`}
                  >
                    <span className="text-slate-500">[{ev.time}]</span>{" "}
                    <span
                      className={
                        ev.label === "ERROR" ? "text-red-400 font-semibold" : "text-sky-400"
                      }
                    >
                      {ev.label}:
                    </span>{" "}
                    <span>{ev.message}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
