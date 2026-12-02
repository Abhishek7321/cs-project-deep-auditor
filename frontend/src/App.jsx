import { useCallback, useEffect, useState } from "react";
import { FileSearch, Loader2, Printer, RefreshCw } from "lucide-react";
import {
  analyzeProjectStream,
  deleteProject,
  fetchProjectById,
  fetchProjects,
  getStoredAnthropicKey,
  setStoredAnthropicKey,
} from "./api/client.js";
import CommandPalette from "./components/CommandPalette.jsx";
import EngineModal from "./components/EngineModal.jsx";
import ProjectMindMap from "./components/ProjectMindMap.jsx";
import Sidebar from "./components/Sidebar.jsx";
import SourcePageDrawer from "./components/SourcePageDrawer.jsx";
import TopBar from "./components/TopBar.jsx";
import UploadTimeline from "./components/UploadTimeline.jsx";
import VivaRubric from "./components/VivaRubric.jsx";
import {
  AgentDebateLog,
  CSXRayExplorer,
  ExecutiveBlueprint,
} from "./components/XRayWorkspace.jsx";

function scrollToSection(id) {
  const el = document.getElementById(id);
  if (el) {
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

export default function App() {
  const [mode, setMode] = useState("VIVA");
  const [anthropicKey, setAnthropicKey] = useState(() => getStoredAnthropicKey());
  const [isEngineModalOpen, setIsEngineModalOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);

  const [projects, setProjects] = useState([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [activeAudit, setActiveAudit] = useState(null);
  const [isLoadingAudit, setIsLoadingAudit] = useState(false);
  const [activePillarIndex, setActivePillarIndex] = useState(0);

  // Per-project live Viva grading state: { [projectId]: { [questionId]: 0|1|2 } }
  const [vivaGradesByProject, setVivaGradesByProject] = useState({});

  // Source Page Excerpt Drawer state
  const [sourceDrawer, setSourceDrawer] = useState({
    isOpen: false,
    pageNumber: 1,
    anchorLabel: "",
    highlightText: "",
  });

  // Live SSE Audit State
  const [isAuditing, setIsAuditing] = useState(false);
  const [activeStage, setActiveStage] = useState(null);
  const [failedStage, setFailedStage] = useState(null);
  const [completedNodes, setCompletedNodes] = useState([]);
  const [timelineEvents, setTimelineEvents] = useState([]);
  const [auditError, setAuditError] = useState("");

  // Global Cmd+K / Ctrl+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const loadHistory = useCallback(async () => {
    try {
      setIsLoadingHistory(true);
      const list = await fetchProjects();
      setProjects(list);
    } catch (err) {
      console.error("Failed to fetch project history:", err);
    } finally {
      setIsLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleSelectProject = useCallback(async (projectId) => {
    try {
      setSelectedProjectId(projectId);
      setIsLoadingAudit(true);
      setAuditError("");
      setActivePillarIndex(0);
      const data = await fetchProjectById(projectId);
      setActiveAudit(data);
    } catch (err) {
      setAuditError(err.message);
    } finally {
      setIsLoadingAudit(false);
    }
  }, []);

  const handleNewAudit = () => {
    setSelectedProjectId(null);
    setActiveAudit(null);
    setAuditError("");
    setFailedStage(null);
    setTimelineEvents([]);
    setCompletedNodes([]);
    setActiveStage(null);
  };

  const handleSaveKey = (key) => {
    setStoredAnthropicKey(key);
    setAnthropicKey(key);
  };

  const handleClearKey = () => {
    setStoredAnthropicKey("");
    setAnthropicKey("");
  };

  const handleDeleteProject = async (projectId) => {
    await deleteProject(projectId);
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
    if (selectedProjectId === projectId) {
      handleNewAudit();
    }
  };

  const handleVerifyPage = (anchorLabel, highlightText = "") => {
    const match = (anchorLabel || "").match(/page\s*(\d+)/i);
    const pageNumber = match ? Number(match[1]) : 1;
    setSourceDrawer({
      isOpen: true,
      pageNumber,
      anchorLabel: anchorLabel || `Page ${pageNumber}`,
      highlightText,
    });
  };

  const handleJumpToPillar = (pillarIndex) => {
    setActivePillarIndex(pillarIndex);
    setTimeout(() => scrollToSection("cs-xray"), 50);
  };

  const handleSetGrade = (questionId, score) => {
    const projectId = activeAudit?.project?.id;
    if (!projectId) return;
    setVivaGradesByProject((prev) => {
      const current = { ...(prev[projectId] || {}) };
      if (score === undefined) {
        delete current[questionId];
      } else {
        current[questionId] = score;
      }
      return { ...prev, [projectId]: current };
    });
  };

  const handleStartAudit = async ({ file, forceRefresh }) => {
    setIsAuditing(true);
    setAuditError("");
    setFailedStage(null);
    setActiveStage("pdf_ingestion");
    setCompletedNodes([]);
    setTimelineEvents([]);

    const PIPELINE_ORDER = [
      "architectNode",
      "parallelAnalystsNode",
      "inquisitorNode",
      "criticNode",
      "persistToNeonNode",
    ];
    let latestCompleted = [];

    const pushLog = (label, message) => {
      const time = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      setTimelineEvents((prev) => [...prev, { time, label, message }]);
    };

    try {
      let resolvedProjectId = null;

      await analyzeProjectStream({
        file,
        mode,
        forceRefresh,
        anthropicKey,
        onEvent: (eventType, data) => {
          if (eventType === "status") {
            setActiveStage(data.stage);
            pushLog("Status", data.message);
          } else if (eventType === "cache_hit") {
            resolvedProjectId = data.projectId;
            latestCompleted = [...PIPELINE_ORDER];
            setCompletedNodes(latestCompleted);
            pushLog("SHA-256 Cache", data.message);
          } else if (eventType === "node_update") {
            const nodeName = data.node;
            setActiveStage(nodeName);
            if (!latestCompleted.includes(nodeName)) {
              latestCompleted = [...latestCompleted, nodeName];
              setCompletedNodes(latestCompleted);
            }
            for (const log of data.executionLogs || []) {
              pushLog(
                log.agent_name,
                `${log.action_summary} (${log.provider_used}, ${log.duration_ms}ms)`
              );
            }
            if (data.critique && !data.critique.approved) {
              pushLog(
                "Critic Reflection",
                `Score ${data.critique.overallScore}/10 — rewriting ${data.critique.rejectedQuestions?.length || 0} question(s)...`
              );
            }
            if (data.projectId) {
              resolvedProjectId = data.projectId;
            }
          } else if (eventType === "complete") {
            resolvedProjectId = data.projectId || resolvedProjectId;
            pushLog("Complete", `Audit ready (Project ID: ${resolvedProjectId})`);
          }
        },
      });

      await loadHistory();
      if (resolvedProjectId) {
        await handleSelectProject(resolvedProjectId);
      }
    } catch (err) {
      const msg = err.message || "Failed to complete audit.";
      const nextStep =
        PIPELINE_ORDER.find((step) => !latestCompleted.includes(step)) ||
        PIPELINE_ORDER[0];
      setFailedStage(nextStep);
      setAuditError(msg);
      pushLog("ERROR", `[ERROR] ${msg}`);
    } finally {
      setIsAuditing(false);
    }
  };

  const activeGrades = activeAudit?.project?.id
    ? vivaGradesByProject[activeAudit.project.id] || {}
    : {};

  const quickJumpLinks = [
    { id: "mind-map", label: "Mind Map" },
    { id: "executive-blueprint", label: "Blueprint" },
    { id: "cs-xray", label: "CS X-Ray" },
    { id: "agent-debate-log", label: "Debate Log" },
    { id: "viva-rubric", label: "Viva Rubric" },
  ];

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#09090B]">
      <TopBar
        mode={mode}
        onModeChange={setMode}
        hasByokKey={Boolean(anthropicKey)}
        onOpenEngineModal={() => setIsEngineModalOpen(true)}
      />

      <div className="flex flex-col lg:flex-row">
        <Sidebar
          projects={projects}
          selectedProjectId={selectedProjectId}
          onSelectProject={handleSelectProject}
          onNewAudit={handleNewAudit}
          onDeleteProject={handleDeleteProject}
          onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
          isLoading={isLoadingHistory}
        />

        <main className="print-full-width flex-1 overflow-y-auto lg:h-[calc(100vh-53px)]">
          {isLoadingAudit ? (
            <div className="flex h-64 items-center justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-[#09090B]" />
            </div>
          ) : activeAudit?.project ? (
            <>
              {/* Sticky Report Action & Quick-Jump Subheader */}
              <div className="no-print sticky top-0 z-20 border-b border-[#E4E4E7] bg-white/85 px-5 py-2 backdrop-blur-md lg:px-7">
                <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2">
                  <nav
                    className="flex flex-wrap items-center gap-1"
                    aria-label="Report Sections"
                  >
                    {quickJumpLinks.map((link) => (
                      <button
                        key={link.id}
                        type="button"
                        onClick={() => scrollToSection(link.id)}
                        className="rounded-md px-2.5 py-1 text-xs font-medium text-[#52525B] transition-colors hover:bg-zinc-100 hover:text-[#09090B]"
                      >
                        {link.label}
                      </button>
                    ))}
                  </nav>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleVerifyPage("Page 1", "")}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-2.5 py-1 text-xs font-medium text-[#09090B] transition-colors hover:bg-zinc-50"
                    >
                      <FileSearch className="h-3.5 w-3.5 text-[#52525B]" />
                      Verify Source
                    </button>
                    <button
                      type="button"
                      onClick={handleNewAudit}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-2.5 py-1 text-xs font-medium text-[#09090B] transition-colors hover:bg-zinc-50"
                    >
                      <RefreshCw className="h-3.5 w-3.5 text-[#52525B]" />
                      Re-Audit
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-zinc-800"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Print Dossier
                    </button>
                  </div>
                </div>
              </div>

              <div className="mx-auto max-w-[1440px] space-y-8 p-5 lg:p-7">
                <ProjectMindMap
                  project={activeAudit.project}
                  questions={activeAudit.generated_questions || []}
                  onJumpToXRay={() => scrollToSection("cs-xray")}
                  onVerifyPage={handleVerifyPage}
                />

                <ExecutiveBlueprint project={activeAudit.project} />

                <CSXRayExplorer
                  project={activeAudit.project}
                  onVerifyPage={handleVerifyPage}
                />

                <AgentDebateLog agentLogs={activeAudit.agent_logs || []} />

                <VivaRubric
                  questions={activeAudit.generated_questions || []}
                  grades={activeGrades}
                  onSetGrade={handleSetGrade}
                  onVerifyPage={handleVerifyPage}
                />
              </div>
            </>
          ) : (
            <div className="p-5 lg:p-7">
              <UploadTimeline
                mode={mode}
                isAuditing={isAuditing}
                activeStage={activeStage}
                failedStage={failedStage}
                completedNodes={completedNodes}
                timelineEvents={timelineEvents}
                errorMessage={auditError}
                onStartAudit={handleStartAudit}
              />
            </div>
          )}
        </main>
      </div>

      <EngineModal
        isOpen={isEngineModalOpen}
        onClose={() => setIsEngineModalOpen(false)}
        anthropicKey={anthropicKey}
        onSaveKey={handleSaveKey}
        onClearKey={handleClearKey}
      />

      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        projects={projects}
        hasActiveAudit={Boolean(activeAudit?.project)}
        onSelectProject={handleSelectProject}
        onJumpToPillar={handleJumpToPillar}
        onPrintDossier={() => window.print()}
        onNewAudit={handleNewAudit}
      />

      <SourcePageDrawer
        isOpen={sourceDrawer.isOpen}
        onClose={() =>
          setSourceDrawer((prev) => ({ ...prev, isOpen: false }))
        }
        pageNumber={sourceDrawer.pageNumber}
        onChangePage={(nextPage) =>
          setSourceDrawer((prev) => ({ ...prev, pageNumber: nextPage }))
        }
        pageCount={activeAudit?.project?.page_count}
        pagesIndex={activeAudit?.project?.pages_index}
        anchorLabel={sourceDrawer.anchorLabel}
        highlightText={sourceDrawer.highlightText}
      />
    </div>
  );
}
