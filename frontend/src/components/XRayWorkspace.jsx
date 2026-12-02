import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Cpu,
  FileSearch,
  Layers,
  Terminal,
} from "lucide-react";
import { resolveArchitecturalLayers } from "./ProjectMindMap.jsx";

const FILTER_PILLARS = [
  "All",
  "DSA",
  "DBMS",
  "OS",
  "Computer Networks",
  "Security",
];

const PILLAR_BADGES = {
  DSA: "bg-[#EEF2FF] text-indigo-700 border-indigo-200/80",
  DBMS: "bg-[#ECFDF5] text-emerald-800 border-emerald-200/80",
  OS: "bg-[#FFFBEB] text-amber-800 border-amber-200/80",
  "Computer Networks": "bg-sky-50 text-sky-700 border-sky-200/80",
  Security: "bg-rose-50 text-rose-700 border-rose-200/80",
};

function mapFullPillarToFilter(fullPillar) {
  if (!fullPillar) return "DSA";
  if (fullPillar.startsWith("DSA")) return "DSA";
  if (fullPillar.startsWith("DBMS")) return "DBMS";
  if (fullPillar.startsWith("OS")) return "OS";
  if (fullPillar.startsWith("Computer Networks")) return "Computer Networks";
  return "Security";
}

function isBoilerplateRoleSummary(roleSummary, layerName) {
  if (!roleSummary) return true;
  const trimmed = roleSummary.trim();
  if (trimmed.startsWith("Functional pipeline stage handling")) return true;
  if (
    layerName &&
    trimmed.toLowerCase() === layerName.trim().toLowerCase()
  ) {
    return true;
  }
  return false;
}

/**
 * Formats inline code/parameters (`foo`, O(N log N), key=val, pkg==1.0) in crisp monospace.
 */
function FormattedTechnicalText({ text }) {
  if (!text) return null;
  const tokenRegex =
    /(`[^`]+`|O\([^)]+\)|[A-Za-z_][A-Za-z0-9_]*==?[A-Za-z0-9_.-]+)/g;
  const parts = text.split(tokenRegex);

  return (
    <>
      {parts.map((part, idx) => {
        if (!part) return null;
        const isBacktick = part.startsWith("`") && part.endsWith("`");
        const isComplexity = /^O\([^)]+\)$/.test(part);
        const isParam = /^[A-Za-z_][A-Za-z0-9_]*==?[A-Za-z0-9_.-]+$/.test(part);

        if (isBacktick || isComplexity || isParam) {
          const clean = isBacktick ? part.slice(1, -1) : part;
          return (
            <code
              key={idx}
              className="mx-0.5 rounded border border-[#E4E4E7] bg-[#FAFAFA] px-1 py-0.5 font-mono text-[11px] text-[#09090B]"
            >
              {clean}
            </code>
          );
        }
        return <span key={idx}>{part}</span>;
      })}
    </>
  );
}

function ClampableText({ text }) {
  const [expanded, setExpanded] = useState(false);
  const isLong = (text || "").length > 180;

  return (
    <div>
      <p
        className={`text-xs leading-relaxed text-[#52525B] ${
          isLong && !expanded ? "line-clamp-2" : ""
        }`}
      >
        <FormattedTechnicalText text={text} />
      </p>
      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="no-print mt-1 font-mono text-[10px] font-medium text-[#09090B] underline decoration-zinc-300 underline-offset-2 hover:decoration-[#09090B]"
        >
          {expanded ? "Show less" : "Expand detail"}
        </button>
      )}
    </div>
  );
}

function parseArchitectureStages(flowText) {
  if (!flowText || typeof flowText !== "string") return [];
  const stages = flowText
    .split(/\s*(?:-->|->|=>|→)\s*/g)
    .map((s) => s.trim())
    .filter(Boolean);
  return stages.length >= 2 ? stages : [];
}

function SystemLayerSpecCard({ layer, index, activeFilter, onVerifyPage }) {
  const layerLabel = `LAYER ${String(index + 1).padStart(2, "0")}`;
  const showRoleSummary = !isBoilerplateRoleSummary(
    layer.roleSummary,
    layer.layerName
  );

  const visibleMechanics =
    activeFilter === "All"
      ? layer.csPillarsInvolved || []
      : (layer.csPillarsInvolved || []).filter(
          (c) => c.pillar === activeFilter
        );

  return (
    <div className="print-card overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
      <div className="grid lg:grid-cols-[32%_68%]">
        {/* Left Zone (32% Identity & Stack) */}
        <div className="flex flex-col justify-between gap-4 border-b border-[#E4E4E7] bg-[#FAFAFA]/70 p-5 lg:border-b-0 lg:border-r">
          <div className="space-y-2.5">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#52525B]">
              {layerLabel}
            </span>
            <h4 className="font-display text-sm font-bold leading-snug text-[#09090B]">
              {layer.layerName}
            </h4>
            {showRoleSummary && (
              <p className="text-xs leading-relaxed text-[#52525B]">
                {layer.roleSummary}
              </p>
            )}

            <div>
              <button
                type="button"
                title="Click to verify source page excerpt"
                onClick={() =>
                  onVerifyPage?.(
                    layer.pageCitation,
                    `${layer.layerName} ${layer.roleSummary || ""}`
                  )
                }
                className="inline-flex items-center gap-1.5 rounded border border-[#E4E4E7] bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-[#09090B] transition-colors hover:border-zinc-400 hover:bg-zinc-50"
              >
                <FileSearch className="h-3 w-3 shrink-0 text-[#52525B]" />
                <span>{layer.pageCitation}</span>
              </button>
            </div>
          </div>

          {Array.isArray(layer.technologies) && layer.technologies.length > 0 && (
            <div className="space-y-1.5 pt-2">
              <span className="font-mono text-[10px] font-medium uppercase tracking-wider text-[#52525B]">
                Stack
              </span>
              <div className="flex flex-wrap gap-1.5">
                {layer.technologies.map((tech, idx) => (
                  <span
                    key={idx}
                    className="rounded border border-[#E4E4E7] bg-white px-2 py-0.5 font-mono text-[11px] text-[#09090B]"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Zone (68% Structured CS Mechanics & Bottleneck) */}
        <div className="flex flex-col justify-between gap-4 p-5">
          <div className="divide-y divide-[#E4E4E7]">
            {visibleMechanics.map((cs, cIdx) => {
              const badgeClass =
                PILLAR_BADGES[cs.pillar] ||
                "bg-zinc-100 text-zinc-700 border-zinc-200";
              return (
                <div
                  key={cIdx}
                  className={cIdx === 0 ? "pb-3.5" : "py-3.5 last:pb-0"}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${badgeClass}`}
                    >
                      {cs.pillar}
                    </span>
                    <span className="font-display text-xs font-bold text-[#09090B]">
                      {cs.specificConcept}
                    </span>
                  </div>
                  <div className="mt-1.5">
                    <ClampableText text={cs.briefHow} />
                  </div>
                </div>
              );
            })}
          </div>

          {layer.keyBottleneck && (
            <div className="rounded-lg border border-amber-200/80 border-l-2 border-l-amber-500 bg-[#FFFBEB]/70 px-3.5 py-2.5 text-xs leading-relaxed text-[#09090B]">
              <span className="font-semibold text-amber-900">Bottleneck: </span>
              <span className="line-clamp-2 inline">
                <FormattedTechnicalText text={layer.keyBottleneck} />
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function PillarSpecCard({ pillarData, index, onVerifyPage }) {
  const shortPillar = mapFullPillarToFilter(pillarData.pillar);
  const badgeClass =
    PILLAR_BADGES[shortPillar] || "bg-zinc-100 text-zinc-700 border-zinc-200";
  const pillarLabel = `PILLAR ${String(index + 1).padStart(2, "0")}`;

  return (
    <div className="print-card overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
      <div className="grid lg:grid-cols-[32%_68%]">
        {/* Left Zone (32% Identity & Citation) */}
        <div className="flex flex-col justify-between gap-4 border-b border-[#E4E4E7] bg-[#FAFAFA]/70 p-5 lg:border-b-0 lg:border-r">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#52525B]">
                {pillarLabel}
              </span>
              <span
                className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${badgeClass}`}
              >
                {shortPillar}
              </span>
            </div>
            <h4 className="font-display text-sm font-bold leading-snug text-[#09090B]">
              {pillarData.pillar}
            </h4>
            <div>
              <button
                type="button"
                title="Click to verify source page excerpt"
                onClick={() =>
                  onVerifyPage?.(
                    pillarData.whereUsed,
                    `${pillarData.pillar} ${pillarData.mechanismsUsed?.[0]?.conceptOrStructure || ""}`
                  )
                }
                className="inline-flex items-center gap-1.5 rounded border border-[#E4E4E7] bg-white px-2.5 py-1 text-left font-mono text-[11px] font-medium text-[#09090B] transition-colors hover:border-zinc-400 hover:bg-zinc-50"
              >
                <FileSearch className="h-3 w-3 shrink-0 text-[#52525B]" />
                <span>{pillarData.whereUsed}</span>
              </button>
            </div>
          </div>

          {Array.isArray(pillarData.architecturalImprovements) &&
            pillarData.architecturalImprovements.length > 0 && (
              <div className="rounded-lg border border-emerald-200/80 bg-[#ECFDF5]/60 p-3">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-800">
                  Recommended Upgrades
                </span>
                <ul className="mt-1.5 space-y-1 text-[11px] leading-relaxed text-[#09090B]">
                  {pillarData.architecturalImprovements.map((imp, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-emerald-600" />
                      <span>
                        <FormattedTechnicalText text={imp} />
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
        </div>

        {/* Right Zone (68% Mechanisms & Bottlenecks) */}
        <div className="flex flex-col justify-between gap-4 p-5">
          <div className="divide-y divide-[#E4E4E7]">
            {(pillarData.mechanismsUsed || []).map((mech, idx) => (
              <div
                key={idx}
                className={idx === 0 ? "pb-3.5" : "py-3.5 last:pb-0"}
              >
                <p className="font-display text-xs font-bold text-[#09090B]">
                  {mech.conceptOrStructure}
                </p>
                <div className="mt-1.5">
                  <ClampableText text={mech.howItWorksHere} />
                </div>
              </div>
            ))}
          </div>

          {Array.isArray(pillarData.bottlenecksAndRisks) &&
            pillarData.bottlenecksAndRisks.length > 0 && (
              <div className="rounded-lg border border-amber-200/80 border-l-2 border-l-amber-500 bg-[#FFFBEB]/70 px-3.5 py-2.5 text-xs leading-relaxed text-[#09090B]">
                <span className="font-semibold text-amber-900">
                  Bottlenecks:{" "}
                </span>
                <FormattedTechnicalText
                  text={pillarData.bottlenecksAndRisks.join(" · ")}
                />
              </div>
            )}
        </div>
      </div>
    </div>
  );
}

export function ExecutiveBlueprint({ project }) {
  const blueprint = project.blueprint || {};
  const academicGaps =
    project.academic_critique?.academicGaps || blueprint.academicGaps || [];
  const realityAudit = project.academic_critique?.realityAudit || [];
  const criticAudit = project.academic_critique?.criticAudit;
  const flowStages = parseArchitectureStages(blueprint.architectureFlow);
  const claimsCount = Array.isArray(blueprint.explicitClaims)
    ? blueprint.explicitClaims.length
    : 0;

  return (
    <section
      id="executive-blueprint"
      className="print-card scroll-mt-14 overflow-hidden rounded-xl border border-[#E4E4E7] bg-white"
    >
      <div className="border-b border-[#E4E4E7] px-6 py-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded border border-indigo-200/80 bg-[#EEF2FF] px-2 py-0.5 font-mono text-[10px] font-semibold text-indigo-700">
            {project.domain_archetype}
          </span>
          {criticAudit?.overallScore && (
            <span className="rounded border border-emerald-200/80 bg-[#ECFDF5] px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-800">
              CRITIC VERIFIED · {criticAudit.overallScore}/10
            </span>
          )}
        </div>
        <h2 className="mt-2 font-display text-lg font-bold tracking-tight text-[#09090B]">
          {project.title}
        </h2>
        {blueprint.problemStatement && (
          <p className="mt-2 text-xs leading-relaxed text-[#52525B]">
            {blueprint.problemStatement}
          </p>
        )}
      </div>

      {/* 2-Column Technical Specification Metadata Grid */}
      <div className="grid grid-cols-2 divide-x divide-y divide-[#E4E4E7] border-b border-[#E4E4E7] bg-[#FAFAFA] sm:grid-cols-4 sm:divide-y-0">
        <div className="px-5 py-3">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#52525B]">
            Document Scope
          </span>
          <p className="mt-0.5 font-mono text-xs font-semibold text-[#09090B]">
            {project.page_count} Pages
          </p>
        </div>
        <div className="px-5 py-3">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#52525B]">
            Detected Archetype
          </span>
          <p className="mt-0.5 font-mono text-xs font-semibold text-[#09090B]">
            {project.domain_archetype}
          </p>
        </div>
        <div className="px-5 py-3">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#52525B]">
            Verified Claims
          </span>
          <p className="mt-0.5 font-mono text-xs font-semibold text-[#09090B]">
            {claimsCount} Citations
          </p>
        </div>
        <div className="px-5 py-3">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#52525B]">
            Critic Score
          </span>
          <p className="mt-0.5 font-mono text-xs font-semibold text-[#09090B]">
            {criticAudit?.overallScore ? `${criticAudit.overallScore} / 10` : "—"}
          </p>
        </div>
      </div>

      <div className="space-y-5 p-6">
        {Array.isArray(blueprint.techStack) && blueprint.techStack.length > 0 && (
          <div>
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#52525B]">
              Extracted Stack
            </span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {blueprint.techStack.map((tech, idx) => (
                <span
                  key={idx}
                  className="rounded border border-[#E4E4E7] bg-[#FAFAFA] px-2 py-0.5 font-mono text-[11px] text-[#09090B]"
                >
                  {tech}
                </span>
              ))}
            </div>
          </div>
        )}

        {blueprint.architectureFlow && (
          <div>
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#52525B]">
              System Pipeline Flow
            </span>
            {flowStages.length >= 2 ? (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {flowStages.map((stage, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <div className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-1.5 text-xs font-medium text-[#09090B]">
                      <span className="mr-1.5 font-mono text-[10px] font-semibold text-[#52525B]">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      {stage}
                    </div>
                    {idx < flowStages.length - 1 && (
                      <ArrowRight
                        className="h-3.5 w-3.5 shrink-0 text-zinc-400"
                        strokeWidth={1.5}
                      />
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-1.5 text-xs leading-relaxed text-[#52525B]">
                {blueprint.architectureFlow}
              </p>
            )}
          </div>
        )}

        {academicGaps.length > 0 && (
          <div className="border-l-2 border-l-red-500 bg-[#FEF2F2]/60 py-3 pl-4 pr-4">
            <h3 className="flex items-center gap-1.5 font-display text-xs font-semibold text-red-900">
              <AlertTriangle className="h-3.5 w-3.5 text-red-600" />
              Academic Rigor &amp; Baseline Gaps
            </h3>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#09090B]">
              {academicGaps.map((gap, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-red-500" />
                  <span>{gap}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Claim vs. Engineering Reality Audit */}
        {realityAudit.length > 0 && (
          <div className="overflow-hidden rounded-xl border border-[#E4E4E7]">
            <div className="flex items-center justify-between border-b border-[#E4E4E7] bg-[#FAFAFA] px-4 py-2.5">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#09090B]">
                Claim vs. Engineering Reality Audit ({realityAudit.length})
              </span>
              <span className="font-mono text-[10px] text-[#52525B]">
                Red-Team Verification
              </span>
            </div>
            <div className="divide-y divide-[#E4E4E7]">
              {realityAudit.map((item, idx) => (
                <div
                  key={idx}
                  className="grid divide-y divide-[#E4E4E7] md:grid-cols-2 md:divide-x md:divide-y-0"
                >
                  <div className="bg-white p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#52525B]">
                        What the Report Claims
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
                          item.severity === "High"
                            ? "border-red-200 bg-[#FEF2F2] text-red-700"
                            : "border-amber-200 bg-[#FFFBEB] text-amber-800"
                        }`}
                      >
                        {item.severity}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs font-medium leading-relaxed text-[#09090B]">
                      {item.claimedFeature}
                    </p>
                  </div>

                  <div className="bg-[#FAFAFA]/60 p-3.5">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#52525B]">
                      What the Stack Actually Does
                    </span>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#09090B]">
                      <FormattedTechnicalText text={item.actualImplementation} />
                    </p>
                    {item.professorProbe && (
                      <p className="mt-2 border-t border-[#E4E4E7] pt-2 text-[11px] text-[#52525B]">
                        <span className="font-mono font-semibold text-[#09090B]">
                          Probe:{" "}
                        </span>
                        {item.professorProbe}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export function CSXRayExplorer({ project, onVerifyPage }) {
  const [lensMode, setLensMode] = useState("BY_LAYER");
  const [pillarFilter, setPillarFilter] = useState("All");

  const domainAnalysis = Array.isArray(project.domain_analysis)
    ? project.domain_analysis
    : [];
  const systemLayers = useMemo(
    () => resolveArchitecturalLayers(project),
    [project]
  );

  const filteredLayers = useMemo(() => {
    if (pillarFilter === "All") return systemLayers;
    return systemLayers.filter((layer) =>
      (layer.csPillarsInvolved || []).some((c) => c.pillar === pillarFilter)
    );
  }, [systemLayers, pillarFilter]);

  const filteredPillars = useMemo(() => {
    if (pillarFilter === "All") return domainAnalysis;
    return domainAnalysis.filter(
      (p) => mapFullPillarToFilter(p.pillar) === pillarFilter
    );
  }, [domainAnalysis, pillarFilter]);

  return (
    <section id="cs-xray" className="scroll-mt-14 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-sm font-bold text-[#09090B]">
            CS Fundamentals Architectural X-Ray
          </h3>
          <p className="text-xs text-[#52525B]">
            3-second architectural scan by functional system layer or CS subject
          </p>
        </div>

        {/* Lens Mode Toggle */}
        <div
          className="no-print inline-flex rounded-lg border border-[#E4E4E7] bg-white p-0.5"
          role="group"
          aria-label="X-Ray Lens"
        >
          <button
            type="button"
            onClick={() => setLensMode("BY_LAYER")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors ${
              lensMode === "BY_LAYER"
                ? "bg-[#18181B] text-white"
                : "text-[#52525B] hover:text-[#09090B]"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            By System Layer
          </button>
          <button
            type="button"
            onClick={() => setLensMode("BY_PILLAR")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors ${
              lensMode === "BY_PILLAR"
                ? "bg-[#18181B] text-white"
                : "text-[#52525B] hover:text-[#09090B]"
            }`}
          >
            <Cpu className="h-3.5 w-3.5" />
            By CS Subject (5 Pillars)
          </button>
        </div>
      </div>

      {/* Quick CS Pillar Filter Pills */}
      <div className="no-print flex flex-wrap items-center gap-1.5">
        {FILTER_PILLARS.map((pill) => {
          const isActive = pillarFilter === pill;
          return (
            <button
              key={pill}
              type="button"
              onClick={() => setPillarFilter(pill)}
              className={`rounded-md border px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                isActive
                  ? "border-[#18181B] bg-[#18181B] text-white"
                  : "border-[#E4E4E7] bg-white text-[#52525B] hover:border-zinc-300 hover:text-[#09090B]"
              }`}
            >
              {pill}
            </button>
          );
        })}
      </div>

      {/* Screen Content */}
      {lensMode === "BY_LAYER" ? (
        <div className="no-print space-y-4">
          {filteredLayers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E4E4E7] bg-white p-8 text-center text-xs text-[#52525B]">
              No system layers mapped to <span className="font-mono font-semibold">{pillarFilter}</span>.
            </div>
          ) : (
            filteredLayers.map((layer, idx) => (
              <SystemLayerSpecCard
                key={idx}
                layer={layer}
                index={idx}
                activeFilter={pillarFilter}
                onVerifyPage={onVerifyPage}
              />
            ))
          )}
        </div>
      ) : (
        <div className="no-print space-y-4">
          {filteredPillars.map((pillarObj, idx) => (
            <PillarSpecCard
              key={pillarObj.pillar}
              pillarData={pillarObj}
              index={idx}
              onVerifyPage={onVerifyPage}
            />
          ))}
        </div>
      )}

      {/* Print-only full 5-pillar view */}
      <div className="hidden print-only space-y-4">
        {domainAnalysis.map((pillarObj, idx) => (
          <PillarSpecCard
            key={pillarObj.pillar}
            pillarData={pillarObj}
            index={idx}
            onVerifyPage={onVerifyPage}
          />
        ))}
      </div>
    </section>
  );
}

export function AgentDebateLog({ agentLogs }) {
  const [logsExpanded, setLogsExpanded] = useState(false);

  return (
    <section
      id="agent-debate-log"
      className="no-print scroll-mt-14 rounded-xl border border-[#E4E4E7] bg-white"
    >
      <button
        type="button"
        onClick={() => setLogsExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between px-5 py-3.5 text-left transition-colors hover:bg-[#FAFAFA]"
      >
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-[#52525B]" />
          <span className="font-display text-xs font-semibold text-[#09090B]">
            Agent Debate &amp; Execution Log ({agentLogs.length} steps)
          </span>
        </div>
        {logsExpanded ? (
          <ChevronDown className="h-4 w-4 text-zinc-400" />
        ) : (
          <ChevronRight className="h-4 w-4 text-zinc-400" />
        )}
      </button>

      {logsExpanded && (
        <div className="border-t border-[#E4E4E7] p-4">
          <div className="divide-y divide-[#E4E4E7] rounded-lg border border-[#E4E4E7]">
            {agentLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-start justify-between gap-2 bg-[#FAFAFA]/60 px-3.5 py-2.5 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#09090B]">
                      {log.agent_name}
                    </span>
                    <span className="rounded border border-[#E4E4E7] bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#52525B]">
                      {log.provider_used}
                    </span>
                  </div>
                  <p className="text-[#52525B]">{log.action_summary}</p>
                </div>
                <span className="font-mono text-[11px] text-zinc-400">
                  {log.duration_ms}ms
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
