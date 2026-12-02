import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Background,
  Controls,
  Handle,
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
  Cpu,
  FileSearch,
  Flame,
  Layers,
  MapPin,
  Play,
  RotateCcw,
  ShieldCheck,
  Square,
  X,
} from "lucide-react";

const ARCHETYPE_LABELS = {
  AI_ML_LLM: "AI / ML",
  FULLSTACK_WEB_MOBILE: "FULL-STACK",
  CYBERSECURITY: "SECURITY",
  SYSTEMS_IOT: "SYSTEMS / IOT",
};

const PILLAR_DOTS = {
  DSA: { label: "DSA", dot: "bg-indigo-500", text: "text-indigo-700" },
  DBMS: { label: "DBMS", dot: "bg-emerald-500", text: "text-emerald-700" },
  OS: { label: "OS", dot: "bg-amber-500", text: "text-amber-700" },
  "Computer Networks": { label: "CN", dot: "bg-sky-500", text: "text-sky-700" },
  Security: { label: "SEC", dot: "bg-red-500", text: "text-red-700" },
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

function isCriticalBottleneck(text) {
  if (!text) return false;
  return /(blocking|single-thread|crash|leak|fail|timeout|deadlock|rate.?limit|bottleneck|o\(n\^2\))/i.test(
    text
  );
}

function matchQuestionsToInspector(questions, { pillars = [], technologies = [], pageCitation = "" }) {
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
        (p === "Security" && (qPillar === "Domain Tech" || qPillar === "Authorship Trap"))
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
 * Resolves blueprint.architecturalLayers, or deterministically synthesizes
 * 3-5 adaptive layers from architectureFlow + domain_analysis for older Neon records.
 */
export function resolveArchitecturalLayers(project) {
  const existing = project?.blueprint?.architecturalLayers;
  if (Array.isArray(existing) && existing.length > 0) {
    return existing;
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

    return {
      layerName: name,
      roleSummary: `Functional pipeline stage handling ${name.toLowerCase()} in ${blueprint.title || "this system"}.`,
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
  });
}

function RootNode({ data }) {
  return (
    <div
      className={`w-[268px] rounded-lg border border-[#E4E4E7] border-l-4 border-l-[#18181B] bg-white p-3.5 transition-colors ${
        data.isSelected ? "ring-2 ring-[#18181B]/15" : ""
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
        Select layer to inspect mechanics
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
    borderClass = "border-[#18181B] ring-2 ring-[#18181B]/25";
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
      className={`relative w-[268px] rounded-lg border bg-white p-3.5 pr-5 transition-all ${borderClass}`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2 !w-2 !border-white !bg-zinc-400"
      />

      <div className="flex items-center justify-between gap-2">
        <span className="rounded bg-[#18181B] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
          {data.seqLabel}
        </span>
        {data.showRiskHeatmap && hasBottleneck && (
          <span
            className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
              isCritical
                ? "border-rose-200 bg-rose-50 text-rose-700"
                : "border-amber-200 bg-amber-50 text-amber-800"
            }`}
          >
            ! BOTTLENECK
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

      <div className="mt-2 flex flex-wrap gap-1">
        {(data.layer.technologies || []).slice(0, 3).map((tech, idx) => (
          <span
            key={idx}
            className="rounded border border-[#E4E4E7] bg-[#FAFAFA] px-1.5 py-0.5 font-mono text-[10px] text-[#52525B]"
          >
            {tech}
          </span>
        ))}
        {(data.layer.technologies || []).length > 3 && (
          <span className="font-mono text-[10px] text-zinc-400">
            +{data.layer.technologies.length - 3}
          </span>
        )}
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

      <Handle
        type="source"
        position={Position.Right}
        className="!opacity-0"
      />
    </div>
  );
}

function LeafNode({ data }) {
  if (data.leafType === "tech") {
    return (
      <div
        className={`w-[248px] rounded-lg border bg-white p-2.5 transition-colors ${
          data.isSelected
            ? "border-[#18181B] ring-2 ring-[#18181B]/10"
            : "border-[#E4E4E7] hover:border-zinc-300"
        }`}
      >
        <Handle
          type="target"
          position={Position.Left}
          className="!h-1.5 !w-1.5 !border-white !bg-zinc-400"
        />
        <div className="flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#52525B]">
          <Cpu className="h-3 w-3 text-zinc-400" />
          Stack
        </div>
        <div className="mt-1.5 flex flex-wrap gap-1">
          {data.technologies.map((t, i) => (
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

  const dotMeta = PILLAR_DOTS[data.csItem.pillar] || PILLAR_DOTS.DSA;

  return (
    <div
      className={`w-[248px] rounded-lg border bg-white p-2.5 transition-colors ${
        data.isSelected
          ? "border-[#18181B] ring-2 ring-[#18181B]/10"
          : "border-[#E4E4E7] hover:border-zinc-300"
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-1.5 !w-1.5 !border-white !bg-zinc-400"
      />
      <div className="flex items-center gap-1.5">
        <span className={`h-2 w-2 rounded-full ${dotMeta.dot}`} />
        <span
          className={`font-mono text-[10px] font-semibold uppercase tracking-wider ${dotMeta.text}`}
        >
          {dotMeta.label}
        </span>
      </div>
      <p className="mt-1 text-[11px] font-medium leading-snug text-[#09090B]">
        {data.csItem.specificConcept}
      </p>
    </div>
  );
}

const NODE_TYPES = {
  rootNode: RootNode,
  layerNode: LayerNode,
  leafNode: LeafNode,
};

function applyDagreLayout(nodes, edges) {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: "LR", nodesep: 38, ranksep: 115, marginx: 32, marginy: 32 });

  for (const node of nodes) {
    const height = node.type === "leafNode" ? 72 : node.type === "layerNode" ? 136 : 112;
    const width = node.type === "leafNode" ? 248 : 268;
    g.setNode(node.id, { width, height });
  }
  for (const edge of edges) {
    g.setEdge(edge.source, edge.target);
  }

  dagre.layout(g);

  return nodes.map((node) => {
    const pos = g.node(node.id);
    const height = node.type === "leafNode" ? 72 : node.type === "layerNode" ? 136 : 112;
    const width = node.type === "leafNode" ? 248 : 268;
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
  const { fitView } = useReactFlow();
  const layers = useMemo(() => resolveArchitecturalLayers(project), [project]);

  const [expandedLayers, setExpandedLayers] = useState(() => new Set(["layer-0"]));
  const [selectedInfo, setSelectedInfo] = useState(null);
  const [inspectorTab, setInspectorTab] = useState("Overview");
  const [showRiskHeatmap, setShowRiskHeatmap] = useState(false);
  const [isTracing, setIsTracing] = useState(false);
  const [traceIndex, setTraceIndex] = useState(-1);

  useEffect(() => {
    setExpandedLayers(new Set(["layer-0"]));
    setSelectedInfo(null);
    setInspectorTab("Overview");
    setIsTracing(false);
    setTraceIndex(-1);
  }, [project?.id]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fitView({ padding: 0.14, duration: 250 });
    }, 40);
    return () => clearTimeout(timer);
  }, [expandedLayers, project?.id, fitView]);

  const buildLayerInspector = useCallback(
    (layer, lIdx) => ({
      nodeId: `layer-${lIdx}`,
      title: `${String(lIdx + 1).padStart(2, "0")} · ${layer.layerName}`,
      pageCitation: layer.pageCitation,
      technologies: layer.technologies || [],
      pillars: (layer.csPillarsInvolved || []).map((c) => c.pillar),
      overview: layer.roleSummary,
      csMechanics: (layer.csPillarsInvolved || [])
        .map((c) => `[${c.pillar}] ${c.specificConcept}\n${c.briefHow}`)
        .join("\n\n"),
      bottlenecks: [layer.keyBottleneck],
    }),
    []
  );

  // Sequential Execution Flow Trace animation
  useEffect(() => {
    if (!isTracing || layers.length === 0) return;

    const currentIdx = traceIndex < 0 ? 0 : traceIndex;
    const layer = layers[currentIdx];
    if (layer) {
      setSelectedInfo(buildLayerInspector(layer, currentIdx));
      setInspectorTab("Overview");
    }

    const timer = setTimeout(() => {
      if (currentIdx + 1 < layers.length) {
        setTraceIndex(currentIdx + 1);
      } else {
        setIsTracing(false);
        setTraceIndex(-1);
      }
    }, 1200);

    return () => clearTimeout(timer);
  }, [isTracing, traceIndex, layers, buildLayerInspector]);

  const { nodes, edges } = useMemo(() => {
    const rawNodes = [];
    const rawEdges = [];

    const rootId = "root";
    const criticScore = project?.academic_critique?.criticAudit?.overallScore;
    const archetypeLabel =
      ARCHETYPE_LABELS[project?.domain_archetype] || project?.domain_archetype;

    rawNodes.push({
      id: rootId,
      type: "rootNode",
      data: {
        title: project?.title,
        archetypeLabel,
        criticScore,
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
            "Click any functional layer node to inspect underlying CS mechanics.",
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
      const isExpanded = expandedLayers.has(layerId);
      const isLayerSelected = selectedInfo?.nodeId === layerId;
      const isTraced = isTracing && traceIndex === lIdx;

      rawNodes.push({
        id: layerId,
        type: "layerNode",
        data: {
          layer,
          seqLabel: String(lIdx + 1).padStart(2, "0"),
          isExpanded,
          isSelected: isLayerSelected,
          isTraced,
          showRiskHeatmap,
          onVerifyPage,
          inspector: buildLayerInspector(layer, lIdx),
        },
        position: { x: 0, y: 0 },
      });

      const isActiveBranch =
        isTraced || isLayerSelected || selectedInfo?.parentLayerId === layerId;

      rawEdges.push({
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

      if (isExpanded) {
        const techLeafId = `${layerId}-tech`;
        rawNodes.push({
          id: techLeafId,
          type: "leafNode",
          data: {
            leafType: "tech",
            technologies: layer.technologies || [],
            isSelected: selectedInfo?.nodeId === techLeafId,
            inspector: {
              nodeId: techLeafId,
              parentLayerId: layerId,
              title: `${layer.layerName} · Stack`,
              pageCitation: layer.pageCitation,
              technologies: layer.technologies || [],
              pillars: (layer.csPillarsInvolved || []).map((c) => c.pillar),
              overview: layer.roleSummary,
              csMechanics: (layer.csPillarsInvolved || [])
                .map((c) => `[${c.pillar}] ${c.specificConcept}: ${c.briefHow}`)
                .join("\n\n"),
              bottlenecks: [layer.keyBottleneck],
            },
          },
          position: { x: 0, y: 0 },
        });
        rawEdges.push({
          id: `e-${layerId}-${techLeafId}`,
          source: layerId,
          target: techLeafId,
          type: "default",
          style: {
            stroke: selectedInfo?.nodeId === techLeafId ? "#18181B" : "#E4E4E7",
            strokeWidth: selectedInfo?.nodeId === techLeafId ? 2 : 1.25,
          },
        });

        (layer.csPillarsInvolved || []).forEach((csItem, cIdx) => {
          const csLeafId = `${layerId}-cs-${cIdx}`;
          rawNodes.push({
            id: csLeafId,
            type: "leafNode",
            data: {
              leafType: "cs",
              csItem,
              isSelected: selectedInfo?.nodeId === csLeafId,
              inspector: {
                nodeId: csLeafId,
                parentLayerId: layerId,
                title: `[${csItem.pillar}] ${csItem.specificConcept}`,
                pageCitation: layer.pageCitation,
                technologies: layer.technologies || [],
                pillars: [csItem.pillar],
                overview: layer.roleSummary,
                csMechanics: csItem.briefHow,
                bottlenecks: [layer.keyBottleneck],
              },
            },
            position: { x: 0, y: 0 },
          });
          rawEdges.push({
            id: `e-${layerId}-${csLeafId}`,
            source: layerId,
            target: csLeafId,
            type: "default",
            style: {
              stroke: selectedInfo?.nodeId === csLeafId ? "#18181B" : "#E4E4E7",
              strokeWidth: selectedInfo?.nodeId === csLeafId ? 2 : 1.25,
            },
          });
        });
      }
    });

    return {
      nodes: applyDagreLayout(rawNodes, rawEdges),
      edges: rawEdges,
    };
  }, [
    layers,
    expandedLayers,
    project,
    selectedInfo,
    showRiskHeatmap,
    isTracing,
    traceIndex,
    onVerifyPage,
    buildLayerInspector,
  ]);

  const linkedQuestions = useMemo(() => {
    if (!selectedInfo) return [];
    return matchQuestionsToInspector(questions, selectedInfo);
  }, [questions, selectedInfo]);

  const handleNodeClick = useCallback((_event, node) => {
    setIsTracing(false);
    setTraceIndex(-1);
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
    }
    if (node.data?.inspector) {
      setSelectedInfo(node.data.inspector);
      setInspectorTab("Overview");
    }
  }, []);

  const allExpanded =
    layers.length > 0 && layers.every((_, idx) => expandedLayers.has(`layer-${idx}`));

  const handleToggleExpandAll = () => {
    if (allExpanded) {
      setExpandedLayers(new Set());
    } else {
      setExpandedLayers(new Set(layers.map((_, idx) => `layer-${idx}`)));
    }
  };

  const handleToggleTrace = () => {
    if (isTracing) {
      setIsTracing(false);
      setTraceIndex(-1);
    } else {
      setTraceIndex(0);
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
              System &amp; CS-Lens Architecture Map
            </h3>
            <p className="text-[11px] text-[#52525B]">
              Click any functional layer to expand CS mechanics; select a node to inspect citations &amp; viva probes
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
            <Flame className={`h-3.5 w-3.5 ${showRiskHeatmap ? "text-rose-600" : "text-[#52525B]"}`} />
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

      <div className="relative h-[580px] w-full bg-[#FAFAFA] lg:h-[640px]">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={NODE_TYPES}
          onNodeClick={handleNodeClick}
          colorMode="light"
          style={{ backgroundColor: "#fafafa" }}
          fitView
          fitViewOptions={{ padding: 0.14 }}
          minZoom={0.35}
          maxZoom={1.6}
          proOptions={{ hideAttribution: true }}
        >
          <Background color="#E4E4E7" gap={20} size={1.2} />
          <Controls showInteractive={false} />
        </ReactFlow>

        {/* Tabbed Node Inspector Drawer with Viva Probes */}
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
                      Functional Role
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
                    Underlying CS Mechanics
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
