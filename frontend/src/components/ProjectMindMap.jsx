import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import dagre from "dagre";
import {
  AlertTriangle,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  Cpu,
  FileSearch,
  Flame,
  GitBranch,
  Layers,
  MapPin,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Square,
  Workflow,
  X,
} from "lucide-react";

const ARCHETYPE_LABELS = {
  AI_ML_LLM: "AI / ML",
  FULLSTACK_WEB_MOBILE: "FULL-STACK",
  CYBERSECURITY: "SECURITY",
  SYSTEMS_IOT: "SYSTEMS / IOT",
};

function mapFullPillarToShort(fullPillar) {
  if (!fullPillar) return "DSA";
  if (fullPillar.startsWith("DSA")) return "DSA";
  if (fullPillar.startsWith("DBMS")) return "DBMS";
  if (fullPillar.startsWith("OS")) return "OS";
  if (fullPillar.startsWith("Computer Networks")) return "Computer Networks";
  return "Security";
}

function formatCompactCitation(rawCitation) {
  if (!rawCitation) return "P.01";
  const pageMatch = rawCitation.match(/page\s*(\d+)/i);
  const secMatch = rawCitation.match(/sec(?:tion)?\s*([\d.]+)/i);
  if (pageMatch && secMatch) {
    return `P.${pageMatch[1].padStart(2, "0")} · SEC ${secMatch[1]}`;
  }
  if (pageMatch) {
    return `P.${pageMatch[1].padStart(2, "0")}`;
  }
  return rawCitation;
}

function detectExecutionPattern(sub) {
  const text = `${sub?.name || ""} ${sub?.workflowDetail || ""} ${sub?.csMechanic || ""}`;
  if (/(parallel|fan-?out|promise\.all|concurrent)/i.test(text)) {
    return "PARALLEL_FANOUT";
  }
  if (/(loop|retry|critic|revision|conditional|fallback|failover)/i.test(text)) {
    return "CONDITIONAL_LOOP";
  }
  return "SEQUENTIAL";
}

function buildTraceSequence(layers, project) {
  const sequence = [
    {
      nodeId: "root",
      parentLayerId: null,
      level: 0,
      pattern: "SEQUENTIAL",
      label: project?.title || "Project Root",
      summary:
        project?.blueprint?.problemStatement ||
        "End-to-end reconstructed CS project architecture.",
      inspector: {
        nodeId: "root",
        title: project?.title,
        pageCitation: `Page 1 (${project?.page_count} Pages)`,
        technologies: project?.blueprint?.techStack || [],
        pillars: ["DSA", "DBMS", "OS", "Computer Networks", "Security"],
        overview:
          project?.blueprint?.problemStatement ||
          "End-to-end reconstructed CS project architecture.",
        csMechanics:
          project?.blueprint?.architectureFlow ||
          "Click any functional layer node to inspect micro-workflows.",
        bottlenecks:
          project?.academic_critique?.academicGaps || [
            "Review individual architectural layers for specific bottlenecks.",
          ],
      },
    },
  ];

  const sortedLayers = [...layers]
    .map((layer, idx) => ({ layer, idx }))
    .sort(
      (a, b) =>
        (a.layer.executionOrder ?? a.idx) - (b.layer.executionOrder ?? b.idx)
    );

  for (const { layer, idx: lIdx } of sortedLayers) {
    const layerId = `layer-${lIdx}`;
    const seqLabel = String(lIdx + 1).padStart(2, "0");

    sequence.push({
      nodeId: layerId,
      parentLayerId: "root",
      level: 1,
      pattern: "SEQUENTIAL",
      label: `${seqLabel} · ${layer.layerName}`,
      summary: layer.roleSummary,
      inspector: {
        nodeId: layerId,
        title: `${seqLabel} · ${layer.layerName}`,
        pageCitation: layer.pageCitation,
        technologies: layer.technologies || [],
        pillars: (layer.csPillarsInvolved || []).map((c) => c.pillar),
        overview: layer.roleSummary,
        csMechanics: (layer.subComponents || [])
          .map((s) => `[${s.stepId}] ${s.name}\n${s.workflowDetail}`)
          .join("\n\n"),
        bottlenecks: [layer.keyBottleneck],
      },
    });

    const sortedSubs = [...(layer.subComponents || [])]
      .map((sub, sIdx) => ({ sub, sIdx }))
      .sort(
        (a, b) =>
          (a.sub.executionOrder ?? a.sIdx) - (b.sub.executionOrder ?? b.sIdx)
      );

    for (const { sub, sIdx } of sortedSubs) {
      const subId = `sub-${lIdx}-${sIdx}`;
      sequence.push({
        nodeId: subId,
        parentLayerId: layerId,
        level: 2,
        pattern: detectExecutionPattern(sub),
        label: `[${sub.stepId}] ${sub.name}`,
        summary: sub.workflowDetail,
        inspector: {
          nodeId: subId,
          parentLayerId: layerId,
          title: `[${sub.stepId}] ${sub.name}`,
          pageCitation: sub.pageCitation || layer.pageCitation,
          technologies: sub.techUsed || [],
          pillars: (layer.csPillarsInvolved || []).map((c) => c.pillar),
          overview: sub.workflowDetail,
          csMechanics: sub.csMechanic
            ? `${sub.csMechanic}\n\n${sub.workflowDetail}`
            : sub.workflowDetail,
          bottlenecks: [layer.keyBottleneck],
        },
      });
    }
  }

  return sequence;
}

function isCriticalBottleneck(text) {
  if (!text) return false;
  return /(blocking|single-thread|crash|leak|fail|timeout|deadlock|rate.?limit|bottleneck|o\(n\^2\))/i.test(
    text
  );
}

function synthesizeSubComponents(layer, layerIndex) {
  const stepPrefix = `${layerIndex + 1}`;
  const csList = Array.isArray(layer.csPillarsInvolved)
    ? layer.csPillarsInvolved
    : [];
  const techs = Array.isArray(layer.technologies) ? layer.technologies : [];

  if (csList.length >= 2) {
    return csList.slice(0, 4).map((cs, sIdx) => ({
      stepId: `${stepPrefix}.${sIdx + 1}`,
      name: cs.specificConcept,
      workflowDetail: cs.briefHow,
      techUsed: techs.length > 0 ? techs : ["Core Module"],
      csMechanic: `${cs.pillar} · ${cs.specificConcept}`,
      pageCitation: layer.pageCitation || "Page 1",
    }));
  }

  const firstCs = csList[0];
  return [
    {
      stepId: `${stepPrefix}.1`,
      name: firstCs?.specificConcept || `${layer.layerName} Execution`,
      workflowDetail:
        firstCs?.briefHow ||
        layer.roleSummary ||
        `Processes ${layer.layerName} inputs and transforms state.`,
      techUsed: techs.slice(0, 3).length > 0 ? techs.slice(0, 3) : ["Core Module"],
      csMechanic: firstCs
        ? `${firstCs.pillar} · ${firstCs.specificConcept}`
        : "Pipeline Execution",
      pageCitation: layer.pageCitation || "Page 1",
    },
    {
      stepId: `${stepPrefix}.2`,
      name: "Error Handling & Bottleneck Guard",
      workflowDetail:
        layer.keyBottleneck ||
        "Validates outputs and manages synchronization across downstream stages.",
      techUsed: techs.slice(1, 4).length > 0 ? techs.slice(1, 4) : techs.slice(0, 2),
      csMechanic: "Resilience & Throughput Control",
      pageCitation: layer.pageCitation || "Page 1",
    },
  ];
}

function matchQuestionsToInspector(
  questions,
  { pillars = [], technologies = [], pageCitation = "" }
) {
  if (!Array.isArray(questions) || questions.length === 0) return [];
  const pageNums = [...(pageCitation || "").matchAll(/page\s*(\d+)/gi)].map(
    (m) => m[1]
  );
  const techTokens = technologies
    .flatMap((t) => t.toLowerCase().split(/[^a-z0-9]+/))
    .filter((w) => w.length >= 3);

  const scored = questions.map((q) => {
    let score = 0;
    const qPillar = q.cs_pillar || "";
    const qAnchor = (q.report_anchor || "").toLowerCase();
    const qText = (q.question || "").toLowerCase();

    for (const p of pillars) {
      if (
        qPillar === p ||
        (p === "Security" &&
          (qPillar === "Domain Tech" || qPillar === "Authorship Trap"))
      ) {
        score += 3;
      }
    }
    for (const pn of pageNums) {
      if (qAnchor.includes(`page ${pn}`)) score += 4;
    }
    for (const tok of techTokens) {
      if (qText.includes(tok)) score += 2;
    }
    return { q, score };
  });

  const matched = scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((s) => s.q);

  return matched.length > 0 ? matched : questions.slice(0, 2);
}

/**
 * Resolves blueprint.architecturalLayers (including backward-compatible synthesis
 * of subComponents for older saved reports in Neon DB).
 */
export function resolveArchitecturalLayers(project) {
  const existing = project?.blueprint?.architecturalLayers;
  if (Array.isArray(existing) && existing.length > 0) {
    return existing.map((layer, idx) => ({
      ...layer,
      subComponents:
        Array.isArray(layer.subComponents) && layer.subComponents.length > 0
          ? layer.subComponents
          : synthesizeSubComponents(layer, idx),
    }));
  }

  const blueprint = project?.blueprint || {};
  const domainAnalysis = Array.isArray(project?.domain_analysis)
    ? project.domain_analysis
    : [];
  const techStack = Array.isArray(blueprint.techStack) ? blueprint.techStack : [];

  const rawStages = (blueprint.architectureFlow || "")
    .split(/\s*(?:-->|->|=>|→)\s*/g)
    .map((s) => s.trim())
    .filter(Boolean);

  const stageNames =
    rawStages.length >= 3
      ? rawStages.slice(0, 5)
      : [
          "Data Ingestion & Preprocessing",
          "Core Processing & Logic Engine",
          "Storage & Persistence Layer",
          "Presentation & Delivery Interface",
        ];

  return stageNames.map((name, idx) => {
    const pillarSource = domainAnalysis[idx % Math.max(1, domainAnalysis.length)];
    const shortPillar = mapFullPillarToShort(pillarSource?.pillar);
    const firstMech = pillarSource?.mechanismsUsed?.[0];
    const techSlice = techStack.slice(idx * 2, idx * 2 + 2);

    const baseLayer = {
      layerName: name,
      roleSummary: `Handles ${name.toLowerCase()} inside the system pipeline.`,
      pageCitation: pillarSource?.whereUsed || "Page 1",
      technologies: techSlice.length > 0 ? techSlice : techStack.slice(0, 2),
      csPillarsInvolved: [
        {
          pillar: shortPillar,
          specificConcept:
            firstMech?.conceptOrStructure || `${shortPillar} Mechanics`,
          briefHow:
            firstMech?.howItWorksHere ||
            "Operates within this pipeline stage to process and route system state.",
        },
      ],
      keyBottleneck:
        pillarSource?.bottlenecksAndRisks?.[0] ||
        "Potential throughput or synchronization bottleneck under concurrent load.",
    };

    return {
      ...baseLayer,
      subComponents: synthesizeSubComponents(baseLayer, idx),
    };
  });
}

function RootNode({ data }) {
  return (
    <div
      className={`w-[260px] rounded-lg border border-[#E4E4E7] border-l-4 border-l-[#18181B] bg-white p-3.5 transition-all duration-300 ${
        data.isTraced
          ? "ring-2 ring-[#18181B]/30 shadow-md"
          : data.isDimmed
            ? "opacity-45"
            : data.isSelected
              ? "ring-2 ring-[#18181B]/15"
              : ""
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#52525B]">
          DOMAIN · {data.archetypeLabel}
        </span>
        {data.criticScore && (
          <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-[#ECFDF5] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-800">
            <ShieldCheck className="h-2.5 w-2.5" />
            VERIFIED {data.criticScore}/10
          </span>
        )}
      </div>
      <p className="mt-2 line-clamp-2 font-display text-xs font-bold leading-snug text-[#09090B]">
        {data.title}
      </p>
      <p className="mt-1.5 font-mono text-[10px] text-zinc-400">
        4-Level Architecture &amp; Workflow Graph
      </p>
      <Handle
        type="source"
        position={Position.Right}
        className="!h-2 !w-2 !border-white !bg-[#18181B]"
      />
    </div>
  );
}

function LayerNode({ data }) {
  const compactRef = formatCompactCitation(data.layer.pageCitation);
  const hasBottleneck = Boolean(data.layer.keyBottleneck);
  const isCritical = isCriticalBottleneck(data.layer.keyBottleneck);

  let borderClass = "border-[#E4E4E7] hover:border-zinc-300";
  if (data.isTraced) {
    borderClass = "border-[#18181B] ring-2 ring-[#18181B]/30 shadow-md";
  } else if (data.isDimmed) {
    borderClass = "border-[#E4E4E7] opacity-45";
  } else if (data.showRiskHeatmap && hasBottleneck) {
    borderClass = isCritical
      ? "border-rose-400 ring-2 ring-rose-500/15"
      : "border-amber-400 ring-2 ring-amber-500/15";
  } else if (data.isSelected) {
    borderClass = "border-[#18181B] ring-2 ring-[#18181B]/10";
  } else if (data.isExpanded) {
    borderClass = "border-zinc-400";
  }

  return (
    <div
      className={`relative w-[264px] rounded-lg border bg-white p-3.5 pr-5 transition-all duration-300 ${borderClass}`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2 !w-2 !border-white !bg-zinc-400"
      />
      <Handle
        id="seq-in"
        type="target"
        position={Position.Top}
        className="!opacity-0"
      />

      <div className="flex items-center justify-between gap-2">
        <span className="rounded bg-[#18181B] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
          {data.seqLabel}
        </span>
        {data.showRiskHeatmap && hasBottleneck ? (
          <span
            className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
              isCritical
                ? "border-rose-200 bg-rose-50 text-rose-700"
                : "border-amber-200 bg-amber-50 text-amber-800"
            }`}
          >
            ! BOTTLENECK
          </span>
        ) : (
          <span className="font-mono text-[10px] text-zinc-400">
            {data.subCount} steps
          </span>
        )}
      </div>

      <p className="mt-1.5 font-display text-xs font-semibold leading-snug text-[#09090B]">
        {data.layer.layerName}
      </p>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          title={`Verify ${data.layer.pageCitation}`}
          onClick={(e) => {
            e.stopPropagation();
            data.onVerifyPage?.(
              data.layer.pageCitation,
              `${data.layer.layerName} ${data.layer.roleSummary}`
            );
          }}
          className="inline-flex items-center gap-1 rounded border border-[#E4E4E7] bg-[#FAFAFA] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#52525B] transition-colors hover:border-zinc-400 hover:text-[#09090B]"
        >
          <MapPin className="h-2.5 w-2.5 shrink-0" />
          <span className="max-w-[160px] truncate">{compactRef}</span>
        </button>
      </div>

      <span
        className={`absolute -right-2.5 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full border font-mono text-[11px] font-semibold transition-colors ${
          data.isExpanded
            ? "border-[#18181B] bg-[#18181B] text-white"
            : "border-[#E4E4E7] bg-white text-[#52525B]"
        }`}
      >
        {data.isExpanded ? "−" : "+"}
      </span>

      <Handle type="source" position={Position.Right} className="!opacity-0" />
      <Handle
        id="seq-out"
        type="source"
        position={Position.Bottom}
        className="!opacity-0"
      />
    </div>
  );
}

function SubComponentNode({ data }) {
  const compactRef = formatCompactCitation(data.sub.pageCitation);
  const pattern = data.pattern;

  let stateClass = "border-[#E4E4E7] hover:border-zinc-300";
  if (data.isTraced) {
    stateClass = "border-[#18181B] ring-2 ring-[#18181B]/30 shadow-md";
  } else if (data.isDimmed) {
    stateClass = "border-[#E4E4E7] opacity-45";
  } else if (data.isSelected) {
    stateClass = "border-[#18181B] ring-2 ring-[#18181B]/10";
  } else if (data.isExpanded) {
    stateClass = "border-zinc-400";
  }

  return (
    <div
      className={`relative w-[256px] rounded-lg border bg-white p-3 pr-5 transition-all duration-300 ${stateClass}`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-1.5 !w-1.5 !border-white !bg-zinc-400"
      />
      <Handle
        id="seq-in"
        type="target"
        position={Position.Top}
        className="!opacity-0"
      />

      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1">
          <span className="inline-flex items-center gap-1 rounded border border-indigo-200/80 bg-[#EEF2FF] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-700">
            <GitBranch className="h-2.5 w-2.5" />
            {data.sub.stepId}
          </span>
          {pattern === "PARALLEL_FANOUT" && (
            <span className="inline-flex items-center gap-1 rounded border border-indigo-200 bg-[#EEF2FF] px-1 py-0.5 font-mono text-[9px] font-semibold text-indigo-700">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-indigo-600" />
              PARALLEL
            </span>
          )}
          {pattern === "CONDITIONAL_LOOP" && (
            <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-[#FFFBEB] px-1 py-0.5 font-mono text-[9px] font-semibold text-amber-800">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />
              LOOP
            </span>
          )}
        </div>
        <span className="font-mono text-[10px] text-zinc-400">
          {compactRef}
        </span>
      </div>

      <p className="mt-1.5 line-clamp-2 font-display text-[11px] font-semibold leading-snug text-[#09090B]">
        {data.sub.name}
      </p>

      <span
        className={`absolute -right-2.5 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full border font-mono text-[11px] font-semibold transition-colors ${
          data.isExpanded
            ? "border-[#18181B] bg-[#18181B] text-white"
            : "border-[#E4E4E7] bg-white text-[#52525B]"
        }`}
      >
        {data.isExpanded ? "−" : "+"}
      </span>

      <Handle type="source" position={Position.Right} className="!opacity-0" />
      <Handle
        id="seq-out"
        type="source"
        position={Position.Bottom}
        className="!opacity-0"
      />
    </div>
  );
}

function LeafNode({ data }) {
  if (data.leafType === "stack") {
    return (
      <div
        className={`w-[260px] rounded-lg border bg-white p-3 transition-all duration-300 ${
          data.isDimmed
            ? "border-[#E4E4E7] opacity-45"
            : data.isSelected
              ? "border-[#18181B] ring-2 ring-[#18181B]/10"
              : "border-[#E4E4E7] hover:border-zinc-300"
        }`}
      >
        <Handle
          type="target"
          position={Position.Left}
          className="!h-1.5 !w-1.5 !border-white !bg-zinc-400"
        />
        <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#52525B]">
          <Cpu className="h-3 w-3 text-zinc-400" />
          MICRO-STACK
        </div>
        <div className="mt-1.5 flex flex-wrap gap-1">
          {(data.techUsed || []).map((t, i) => (
            <span
              key={i}
              className="rounded border border-[#E4E4E7] bg-[#FAFAFA] px-1.5 py-0.5 font-mono text-[10px] text-[#09090B]"
            >
              {t}
            </span>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`w-[268px] rounded-lg border bg-white p-3 transition-all duration-300 ${
        data.isDimmed
          ? "border-[#E4E4E7] opacity-45"
          : data.isSelected
            ? "border-[#18181B] ring-2 ring-[#18181B]/10"
            : "border-[#E4E4E7] hover:border-zinc-300"
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-1.5 !w-1.5 !border-white !bg-zinc-400"
      />
      <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
        <Workflow className="h-3 w-3 text-emerald-600" />
        FLOW / MECHANISM
      </div>
      <p className="mt-1 line-clamp-3 text-[11px] leading-relaxed text-[#09090B]">
        {data.workflowDetail}
      </p>
      {data.csMechanic && (
        <span className="mt-1.5 inline-block rounded border border-[#E4E4E7] bg-[#FAFAFA] px-1.5 py-0.5 font-mono text-[10px] text-[#52525B]">
          {data.csMechanic}
        </span>
      )}
    </div>
  );
}

const NODE_TYPES = {
  rootNode: RootNode,
  layerNode: LayerNode,
  subComponentNode: SubComponentNode,
  leafNode: LeafNode,
};

function applyDagreLayout(nodes, hierarchyEdges) {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: "LR", nodesep: 34, ranksep: 105, marginx: 32, marginy: 32 });

  for (const node of nodes) {
    let width = 264;
    let height = 110;
    if (node.type === "rootNode") {
      width = 260;
      height = 112;
    } else if (node.type === "subComponentNode") {
      width = 256;
      height = 84;
    } else if (node.type === "leafNode") {
      width = 268;
      height = 96;
    }
    g.setNode(node.id, { width, height });
  }

  for (const edge of hierarchyEdges) {
    g.setEdge(edge.source, edge.target);
  }

  dagre.layout(g);

  return nodes.map((node) => {
    const pos = g.node(node.id);
    let width = 264;
    let height = 110;
    if (node.type === "rootNode") {
      width = 260;
      height = 112;
    } else if (node.type === "subComponentNode") {
      width = 256;
      height = 84;
    } else if (node.type === "leafNode") {
      width = 268;
      height = 96;
    }
    return {
      ...node,
      position: {
        x: pos.x - width / 2,
        y: pos.y - height / 2,
      },
    };
  });
}

function MindMapCanvas({ project, questions = [], onJumpToXRay, onVerifyPage }) {
  const { fitView, setCenter } = useReactFlow();
  const layers = useMemo(() => resolveArchitecturalLayers(project), [project]);
  const traceSequence = useMemo(
    () => buildTraceSequence(layers, project),
    [layers, project]
  );

  const [expandedLayers, setExpandedLayers] = useState(() => new Set(["layer-0"]));
  const [expandedSubs, setExpandedSubs] = useState(() => new Set(["sub-0-0"]));
  const [selectedInfo, setSelectedInfo] = useState(null);
  const [inspectorTab, setInspectorTab] = useState("Overview");
  const [showRiskHeatmap, setShowRiskHeatmap] = useState(false);
  const [isTracing, setIsTracing] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [traceCursor, setTraceCursor] = useState(-1);

  const activeTraceStep =
    isTracing && traceCursor >= 0 && traceCursor < traceSequence.length
      ? traceSequence[traceCursor]
      : null;

  useEffect(() => {
    setExpandedLayers(new Set(["layer-0"]));
    setExpandedSubs(new Set(["sub-0-0"]));
    setSelectedInfo(null);
    setInspectorTab("Overview");
    setIsTracing(false);
    setIsPaused(false);
    setTraceCursor(-1);
  }, [project?.id]);

  // Fit view on manual expand/collapse (only when NOT actively tracing)
  useEffect(() => {
    if (isTracing) return;
    const timer = setTimeout(() => {
      fitView({ padding: 0.14, duration: 250 });
    }, 45);
    return () => clearTimeout(timer);
  }, [expandedLayers, expandedSubs, project?.id, isTracing, fitView]);

  const buildLayerInspector = useCallback(
    (layer, lIdx) => ({
      nodeId: `layer-${lIdx}`,
      title: `${String(lIdx + 1).padStart(2, "0")} · ${layer.layerName}`,
      pageCitation: layer.pageCitation,
      technologies: layer.technologies || [],
      pillars: (layer.csPillarsInvolved || []).map((c) => c.pillar),
      overview: layer.roleSummary,
      csMechanics: (layer.subComponents || [])
        .map((s) => `[${s.stepId}] ${s.name}\n${s.workflowDetail}`)
        .join("\n\n"),
      bottlenecks: [layer.keyBottleneck],
    }),
    []
  );

  // Sync auto-expand + Node Inspector whenever traceCursor changes
  useEffect(() => {
    if (!isTracing || !activeTraceStep) return;

    if (activeTraceStep.level === 1) {
      setExpandedLayers((prev) => {
        if (prev.has(activeTraceStep.nodeId)) return prev;
        const next = new Set(prev);
        next.add(activeTraceStep.nodeId);
        return next;
      });
    } else if (activeTraceStep.level === 2 && activeTraceStep.parentLayerId) {
      setExpandedLayers((prev) => {
        if (prev.has(activeTraceStep.parentLayerId)) return prev;
        const next = new Set(prev);
        next.add(activeTraceStep.parentLayerId);
        return next;
      });
      setExpandedSubs((prev) => {
        if (prev.has(activeTraceStep.nodeId)) return prev;
        const next = new Set(prev);
        next.add(activeTraceStep.nodeId);
        return next;
      });
    }

    if (activeTraceStep.inspector) {
      setSelectedInfo(activeTraceStep.inspector);
      setInspectorTab("Overview");
    }
  }, [isTracing, activeTraceStep]);

  // Auto-advance timer during playback
  useEffect(() => {
    if (!isTracing || isPaused || traceSequence.length === 0) return;

    const timer = setTimeout(() => {
      if (traceCursor + 1 < traceSequence.length) {
        setTraceCursor((c) => c + 1);
      } else {
        setIsTracing(false);
        setIsPaused(false);
        setTraceCursor(-1);
        fitView({ padding: 0.14, duration: 350 });
      }
    }, 1500);

    return () => clearTimeout(timer);
  }, [isTracing, isPaused, traceCursor, traceSequence.length, fitView]);

  const { nodes, edges } = useMemo(() => {
    const rawNodes = [];
    const hierarchyEdges = [];
    const sequentialEdges = [];

    const rootId = "root";
    const criticScore = project?.academic_critique?.criticAudit?.overallScore;
    const archetypeLabel =
      ARCHETYPE_LABELS[project?.domain_archetype] || project?.domain_archetype;

    const tracedNodeId = activeTraceStep?.nodeId || null;
    const tracedParentLayerId = activeTraceStep?.parentLayerId || null;

    rawNodes.push({
      id: rootId,
      type: "rootNode",
      data: {
        title: project?.title,
        archetypeLabel,
        criticScore,
        isTraced: tracedNodeId === rootId,
        isDimmed: Boolean(isTracing && tracedNodeId !== rootId),
        isSelected: selectedInfo?.nodeId === rootId,
        inspector: {
          nodeId: rootId,
          title: project?.title,
          pageCitation: `Page 1 (${project?.page_count} Pages)`,
          technologies: project?.blueprint?.techStack || [],
          pillars: ["DSA", "DBMS", "OS", "Computer Networks", "Security"],
          overview:
            project?.blueprint?.problemStatement ||
            "End-to-end reconstructed CS project architecture.",
          csMechanics:
            project?.blueprint?.architectureFlow ||
            "Click any functional layer node to inspect micro-workflows.",
          bottlenecks:
            project?.academic_critique?.academicGaps || [
              "Review individual architectural layers for specific bottlenecks.",
            ],
        },
      },
      position: { x: 0, y: 0 },
    });

    layers.forEach((layer, lIdx) => {
      const layerId = `layer-${lIdx}`;
      const isLayerExpanded = expandedLayers.has(layerId);
      const isLayerSelected = selectedInfo?.nodeId === layerId;
      const isTraced = tracedNodeId === layerId;
      const isLayerDimmed = Boolean(
        isTracing && !isTraced && tracedParentLayerId !== layerId
      );
      const subList = layer.subComponents || [];

      rawNodes.push({
        id: layerId,
        type: "layerNode",
        data: {
          layer,
          seqLabel: String(lIdx + 1).padStart(2, "0"),
          subCount: subList.length,
          isExpanded: isLayerExpanded,
          isSelected: isLayerSelected,
          isTraced,
          isDimmed: isLayerDimmed,
          showRiskHeatmap,
          onVerifyPage,
          inspector: buildLayerInspector(layer, lIdx),
        },
        position: { x: 0, y: 0 },
      });

      const isActiveBranch =
        isTraced ||
        tracedParentLayerId === layerId ||
        isLayerSelected ||
        selectedInfo?.parentLayerId === layerId;

      hierarchyEdges.push({
        id: `e-${rootId}-${layerId}`,
        source: rootId,
        target: layerId,
        type: "default",
        animated: isActiveBranch,
        style: {
          stroke: isActiveBranch ? "#18181B" : "#D4D4D8",
          strokeWidth: isActiveBranch ? 2 : 1.25,
        },
      });

      // Sequential dashed flow edge between Level 1 layers (01 -> 02 -> 03...)
      if (lIdx > 0) {
        sequentialEdges.push({
          id: `seq-layer-${lIdx - 1}-${lIdx}`,
          source: `layer-${lIdx - 1}`,
          sourceHandle: "seq-out",
          target: layerId,
          targetHandle: "seq-in",
          type: "straight",
          markerEnd: {
            type: MarkerType.ArrowClosed,
            width: 12,
            height: 12,
            color: "#A1A1AA",
          },
          style: {
            stroke: "#A1A1AA",
            strokeWidth: 1.25,
            strokeDasharray: "4 4",
          },
        });
      }

      if (isLayerExpanded) {
        subList.forEach((sub, sIdx) => {
          const subId = `sub-${lIdx}-${sIdx}`;
          const isSubExpanded = expandedSubs.has(subId);
          const isSubSelected = selectedInfo?.nodeId === subId;
          const isSubTraced = tracedNodeId === subId;
          const isSubDimmed = Boolean(isTracing && !isSubTraced);

          rawNodes.push({
            id: subId,
            type: "subComponentNode",
            data: {
              sub,
              pattern: detectExecutionPattern(sub),
              isExpanded: isSubExpanded,
              isSelected: isSubSelected,
              isTraced: isSubTraced,
              isDimmed: isSubDimmed,
              inspector: {
                nodeId: subId,
                parentLayerId: layerId,
                title: `[${sub.stepId}] ${sub.name}`,
                pageCitation: sub.pageCitation || layer.pageCitation,
                technologies: sub.techUsed || [],
                pillars: (layer.csPillarsInvolved || []).map((c) => c.pillar),
                overview: sub.workflowDetail,
                csMechanics: sub.csMechanic
                  ? `${sub.csMechanic}\n\n${sub.workflowDetail}`
                  : sub.workflowDetail,
                bottlenecks: [layer.keyBottleneck],
              },
            },
            position: { x: 0, y: 0 },
          });

          hierarchyEdges.push({
            id: `e-${layerId}-${subId}`,
            source: layerId,
            target: subId,
            type: "default",
            animated: isSubTraced,
            style: {
              stroke: isSubTraced || isSubSelected ? "#18181B" : "#D4D4D8",
              strokeWidth: isSubTraced || isSubSelected ? 2.25 : 1.25,
            },
          });

          if (sIdx > 0) {
            sequentialEdges.push({
              id: `seq-sub-${lIdx}-${sIdx - 1}-${sIdx}`,
              source: `sub-${lIdx}-${sIdx - 1}`,
              sourceHandle: "seq-out",
              target: subId,
              targetHandle: "seq-in",
              type: "straight",
              markerEnd: {
                type: MarkerType.ArrowClosed,
                width: 10,
                height: 10,
                color: "#CBD5E1",
              },
              style: {
                stroke: "#CBD5E1",
                strokeWidth: 1.2,
                strokeDasharray: "3 3",
              },
            });
          }

          if (isSubExpanded) {
            const flowLeafId = `leaf-${lIdx}-${sIdx}-flow`;
            const stackLeafId = `leaf-${lIdx}-${sIdx}-stack`;

            rawNodes.push({
              id: flowLeafId,
              type: "leafNode",
              data: {
                leafType: "flow",
                workflowDetail: sub.workflowDetail,
                csMechanic: sub.csMechanic,
                isDimmed: Boolean(isTracing && tracedNodeId !== subId),
                isSelected: selectedInfo?.nodeId === flowLeafId,
                inspector: {
                  nodeId: flowLeafId,
                  parentLayerId: layerId,
                  title: `${sub.stepId} · Flow & Mechanism`,
                  pageCitation: sub.pageCitation || layer.pageCitation,
                  technologies: sub.techUsed || [],
                  pillars: (layer.csPillarsInvolved || []).map((c) => c.pillar),
                  overview: sub.workflowDetail,
                  csMechanics: sub.csMechanic
                    ? `${sub.csMechanic}\n\n${sub.workflowDetail}`
                    : sub.workflowDetail,
                  bottlenecks: [layer.keyBottleneck],
                },
              },
              position: { x: 0, y: 0 },
            });

            rawNodes.push({
              id: stackLeafId,
              type: "leafNode",
              data: {
                leafType: "stack",
                techUsed: sub.techUsed || [],
                isDimmed: Boolean(isTracing && tracedNodeId !== subId),
                isSelected: selectedInfo?.nodeId === stackLeafId,
                inspector: {
                  nodeId: stackLeafId,
                  parentLayerId: layerId,
                  title: `${sub.stepId} · Micro-Stack`,
                  pageCitation: sub.pageCitation || layer.pageCitation,
                  technologies: sub.techUsed || [],
                  pillars: (layer.csPillarsInvolved || []).map((c) => c.pillar),
                  overview: sub.workflowDetail,
                  csMechanics: `Technologies: ${(sub.techUsed || []).join(", ")}`,
                  bottlenecks: [layer.keyBottleneck],
                },
              },
              position: { x: 0, y: 0 },
            });

            hierarchyEdges.push({
              id: `e-${subId}-${flowLeafId}`,
              source: subId,
              target: flowLeafId,
              type: "default",
              style: {
                stroke: selectedInfo?.nodeId === flowLeafId ? "#18181B" : "#E4E4E7",
                strokeWidth: selectedInfo?.nodeId === flowLeafId ? 2 : 1.25,
              },
            });

            hierarchyEdges.push({
              id: `e-${subId}-${stackLeafId}`,
              source: subId,
              target: stackLeafId,
              type: "default",
              style: {
                stroke: selectedInfo?.nodeId === stackLeafId ? "#18181B" : "#E4E4E7",
                strokeWidth: selectedInfo?.nodeId === stackLeafId ? 2 : 1.25,
              },
            });
          }
        });
      }
    });

    return {
      nodes: applyDagreLayout(rawNodes, hierarchyEdges),
      edges: [...hierarchyEdges, ...sequentialEdges],
    };
  }, [
    layers,
    expandedLayers,
    expandedSubs,
    project,
    selectedInfo,
    showRiskHeatmap,
    isTracing,
    activeTraceStep,
    onVerifyPage,
    buildLayerInspector,
  ]);

  // Smooth camera tracking onto each active trace node
  useEffect(() => {
    if (!isTracing || !activeTraceStep) return;
    const targetNode = nodes.find((n) => n.id === activeTraceStep.nodeId);
    if (!targetNode) return;

    const timer = setTimeout(() => {
      setCenter(targetNode.position.x + 132, targetNode.position.y + 52, {
        zoom: 0.92,
        duration: 450,
      });
    }, 60);

    return () => clearTimeout(timer);
  }, [isTracing, activeTraceStep, nodes, setCenter]);

  const linkedQuestions = useMemo(() => {
    if (!selectedInfo) return [];
    return matchQuestionsToInspector(questions, selectedInfo);
  }, [questions, selectedInfo]);

  const handleNodeClick = useCallback((_event, node) => {
    setIsTracing(false);
    setIsPaused(false);
    setTraceCursor(-1);

    if (node.type === "layerNode") {
      setExpandedLayers((prev) => {
        const next = new Set(prev);
        if (next.has(node.id)) {
          next.delete(node.id);
        } else {
          next.add(node.id);
        }
        return next;
      });
    } else if (node.type === "subComponentNode") {
      setExpandedSubs((prev) => {
        const next = new Set(prev);
        if (next.has(node.id)) {
          next.delete(node.id);
        } else {
          next.add(node.id);
        }
        return next;
      });
    }

    if (node.data?.inspector) {
      setSelectedInfo(node.data.inspector);
      setInspectorTab("Overview");
    }
  }, []);

  const allExpanded =
    layers.length > 0 &&
    layers.every((layer, lIdx) => {
      if (!expandedLayers.has(`layer-${lIdx}`)) return false;
      return (layer.subComponents || []).every((_, sIdx) =>
        expandedSubs.has(`sub-${lIdx}-${sIdx}`)
      );
    });

  const handleToggleExpandAll = () => {
    if (allExpanded) {
      setExpandedLayers(new Set());
      setExpandedSubs(new Set());
    } else {
      const nextLayers = new Set();
      const nextSubs = new Set();
      layers.forEach((layer, lIdx) => {
        nextLayers.add(`layer-${lIdx}`);
        (layer.subComponents || []).forEach((_, sIdx) => {
          nextSubs.add(`sub-${lIdx}-${sIdx}`);
        });
      });
      setExpandedLayers(nextLayers);
      setExpandedSubs(nextSubs);
    }
  };

  const handleToggleTrace = () => {
    if (isTracing) {
      setIsTracing(false);
      setIsPaused(false);
      setTraceCursor(-1);
      fitView({ padding: 0.14, duration: 300 });
    } else {
      setTraceCursor(0);
      setIsPaused(false);
      setIsTracing(true);
    }
  };

  return (
    <section
      id="mind-map"
      className="no-print scroll-mt-14 overflow-hidden rounded-xl border border-[#E4E4E7] bg-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E7] px-5 py-3">
        <div className="flex items-center gap-2.5">
          <Layers className="h-4 w-4 text-[#09090B]" />
          <div>
            <h3 className="font-display text-sm font-bold text-[#09090B]">
              4-Level System &amp; CS-Lens Workflow Graph
            </h3>
            <p className="text-[11px] text-[#52525B]">
              Expand functional layers → micro-workflows → execution mechanics &amp; stack
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowRiskHeatmap((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
              showRiskHeatmap
                ? "border-rose-300 bg-rose-50 text-rose-800"
                : "border-[#E4E4E7] bg-white text-[#09090B] hover:bg-zinc-50"
            }`}
          >
            <Flame
              className={`h-3.5 w-3.5 ${
                showRiskHeatmap ? "text-rose-600" : "text-[#52525B]"
              }`}
            />
            Risk Heatmap
          </button>
          <button
            type="button"
            onClick={handleToggleTrace}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
              isTracing
                ? "border-[#18181B] bg-[#18181B] text-white"
                : "border-[#E4E4E7] bg-white text-[#09090B] hover:bg-zinc-50"
            }`}
          >
            {isTracing ? (
              <>
                <Square className="h-3 w-3 fill-current" />
                Stop Trace
              </>
            ) : (
              <>
                <Play className="h-3 w-3" />
                Trace Flow
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleToggleExpandAll}
            className="rounded-lg border border-[#E4E4E7] bg-white px-2.5 py-1 text-xs font-medium text-[#09090B] transition-colors hover:bg-zinc-50"
          >
            {allExpanded ? "Collapse All" : "Expand All"}
          </button>
          <button
            type="button"
            onClick={() => fitView({ padding: 0.14, duration: 300 })}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-2.5 py-1 text-xs font-medium text-[#09090B] transition-colors hover:bg-zinc-50"
          >
            <RotateCcw className="h-3 w-3" />
            Reset View
          </button>
        </div>
      </div>

      <div className="relative h-[600px] w-full bg-[#FAFAFA] lg:h-[660px]">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={NODE_TYPES}
          onNodeClick={handleNodeClick}
          colorMode="light"
          style={{ backgroundColor: "#fafafa" }}
          fitView
          fitViewOptions={{ padding: 0.14 }}
          minZoom={0.3}
          maxZoom={1.6}
          proOptions={{ hideAttribution: true }}
        >
          <Background color="#E4E4E7" gap={20} size={1.2} />
          <Controls showInteractive={false} />
        </ReactFlow>

        {/* Floating Trace Control Pill */}
        {isTracing && activeTraceStep && (
          <div className="absolute bottom-4 left-4 z-10 flex w-[420px] max-w-[calc(100%-2rem)] flex-col gap-2 rounded-xl border border-[#E4E4E7] bg-white/95 p-3.5 shadow-lg backdrop-blur-md">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <span className="shrink-0 rounded bg-[#18181B] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                  Step {traceCursor + 1}/{traceSequence.length}
                </span>
                <span className="truncate font-display text-xs font-bold text-[#09090B]">
                  {activeTraceStep.label}
                </span>
              </div>
              {activeTraceStep.pattern === "PARALLEL_FANOUT" && (
                <span className="shrink-0 rounded border border-indigo-200 bg-[#EEF2FF] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-indigo-700">
                  PARALLEL
                </span>
              )}
              {activeTraceStep.pattern === "CONDITIONAL_LOOP" && (
                <span className="shrink-0 rounded border border-amber-200 bg-[#FFFBEB] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-amber-800">
                  LOOP
                </span>
              )}
            </div>

            <p className="line-clamp-1 text-[11px] text-[#52525B]">
              {activeTraceStep.summary}
            </p>

            <div className="flex items-center gap-1.5 pt-0.5">
              <button
                type="button"
                disabled={traceCursor <= 0}
                onClick={() => {
                  setIsPaused(true);
                  setTraceCursor((c) => Math.max(0, c - 1));
                }}
                className="inline-flex items-center gap-1 rounded-md border border-[#E4E4E7] bg-white px-2 py-1 text-[11px] font-medium text-[#09090B] hover:bg-zinc-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-3 w-3" />
                Prev
              </button>
              <button
                type="button"
                onClick={() => setIsPaused((p) => !p)}
                className="inline-flex items-center gap-1 rounded-md bg-[#18181B] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-zinc-800"
              >
                {isPaused ? (
                  <>
                    <Play className="h-3 w-3" />
                    Resume
                  </>
                ) : (
                  <>
                    <Pause className="h-3 w-3" />
                    Pause
                  </>
                )}
              </button>
              <button
                type="button"
                disabled={traceCursor + 1 >= traceSequence.length}
                onClick={() => {
                  setIsPaused(true);
                  setTraceCursor((c) =>
                    Math.min(traceSequence.length - 1, c + 1)
                  );
                }}
                className="inline-flex items-center gap-1 rounded-md border border-[#E4E4E7] bg-white px-2 py-1 text-[11px] font-medium text-[#09090B] hover:bg-zinc-50 disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={handleToggleTrace}
                className="ml-auto inline-flex items-center gap-1 rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2 py-1 text-[11px] font-medium text-[#52525B] hover:text-[#09090B]"
              >
                <Square className="h-2.5 w-2.5 fill-current" />
                Stop
              </button>
            </div>
          </div>
        )}

        {selectedInfo && (
          <aside className="absolute bottom-4 right-4 top-4 z-10 flex w-80 max-w-[calc(100%-2rem)] flex-col overflow-hidden rounded-xl border border-[#E4E4E7] bg-white/95 shadow-lg backdrop-blur-md">
            <div className="flex items-start justify-between gap-2 border-b border-[#E4E4E7] px-4 py-3">
              <div>
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#52525B]">
                  Node Inspector
                </span>
                <h4 className="mt-0.5 font-display text-xs font-bold leading-snug text-[#09090B]">
                  {selectedInfo.title}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInfo(null)}
                className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-[#09090B]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex border-b border-[#E4E4E7] bg-[#FAFAFA] px-2 pt-1.5">
              {["Overview", "CS Mechanics", "Bottlenecks", "Viva Probes"].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setInspectorTab(tab)}
                  className={`border-b-2 px-2 py-1.5 text-[10px] font-medium transition-colors ${
                    inspectorTab === tab
                      ? "border-[#18181B] text-[#09090B]"
                      : "border-transparent text-[#52525B] hover:text-[#09090B]"
                  }`}
                >
                  {tab}
                  {tab === "Viva Probes" && linkedQuestions.length > 0
                    ? ` (${linkedQuestions.length})`
                    : ""}
                </button>
              ))}
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
              {inspectorTab === "Overview" && (
                <>
                  <div>
                    <span className="font-mono text-[10px] font-medium uppercase tracking-wider text-[#52525B]">
                      Source Citation
                    </span>
                    <div className="mt-1 font-mono text-[11px] text-[#09090B]">
                      {selectedInfo.pageCitation}
                    </div>
                  </div>
                  {selectedInfo.technologies?.length > 0 && (
                    <div>
                      <span className="font-mono text-[10px] font-medium uppercase tracking-wider text-[#52525B]">
                        Technologies
                      </span>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {selectedInfo.technologies.map((t, i) => (
                          <span
                            key={i}
                            className="rounded border border-[#E4E4E7] bg-[#FAFAFA] px-1.5 py-0.5 font-mono text-[10px] text-[#09090B]"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  <div>
                    <span className="font-mono text-[10px] font-medium uppercase tracking-wider text-[#52525B]">
                      Workflow / Role Detail
                    </span>
                    <p className="mt-1 text-xs leading-relaxed text-[#52525B]">
                      {selectedInfo.overview}
                    </p>
                  </div>
                </>
              )}

              {inspectorTab === "CS Mechanics" && (
                <div>
                  <span className="font-mono text-[10px] font-medium uppercase tracking-wider text-[#52525B]">
                    Micro-Workflows &amp; CS Mechanics
                  </span>
                  <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-[#09090B]">
                    {selectedInfo.csMechanics}
                  </p>
                </div>
              )}

              {inspectorTab === "Bottlenecks" && (
                <div className="space-y-2">
                  {(selectedInfo.bottlenecks || []).map((b, i) => (
                    <div
                      key={i}
                      className="rounded-lg border border-amber-200/80 bg-[#FFFBEB] p-3"
                    >
                      <span className="flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-900">
                        <AlertTriangle className="h-3 w-3 text-amber-600" />
                        Risk / Bottleneck
                      </span>
                      <p className="mt-1 text-xs leading-relaxed text-amber-950">
                        {b}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {inspectorTab === "Viva Probes" && (
                <div className="space-y-2.5">
                  {linkedQuestions.length === 0 ? (
                    <p className="text-xs text-[#52525B]">
                      No linked viva questions available for this node yet.
                    </p>
                  ) : (
                    linkedQuestions.map((q) => (
                      <div
                        key={q.id}
                        className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="rounded border border-[#E4E4E7] bg-white px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#09090B]">
                            {q.cs_pillar}
                          </span>
                          <span className="font-mono text-[9px] text-[#52525B]">
                            {q.report_anchor}
                          </span>
                        </div>
                        <p className="mt-1.5 text-[11px] font-medium leading-snug text-[#09090B]">
                          {q.question}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="space-y-1.5 border-t border-[#E4E4E7] bg-[#FAFAFA] p-3">
              <button
                type="button"
                onClick={() =>
                  onVerifyPage?.(
                    selectedInfo.pageCitation,
                    `${selectedInfo.title} ${selectedInfo.csMechanics}`
                  )
                }
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs font-medium text-[#09090B] transition-colors hover:bg-zinc-100"
              >
                <FileSearch className="h-3.5 w-3.5" />
                Inspect Source Page
              </button>
              <button
                type="button"
                onClick={onJumpToXRay}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#18181B] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-zinc-800"
              >
                <span>Jump to Full Textual Audit</span>
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
            </div>
          </aside>
        )}
      </div>
    </section>
  );
}

export default function ProjectMindMap({
  project,
  questions,
  onJumpToXRay,
  onVerifyPage,
}) {
  return (
    <ReactFlowProvider>
      <MindMapCanvas
        project={project}
        questions={questions}
        onJumpToXRay={onJumpToXRay}
        onVerifyPage={onVerifyPage}
      />
    </ReactFlowProvider>
  );
}
