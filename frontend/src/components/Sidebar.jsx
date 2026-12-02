import { useState } from "react";
import { FileText, Plus, Search, Trash2 } from "lucide-react";

const ARCHETYPE_BADGES = {
  AI_ML_LLM: "bg-[#EEF2FF] text-indigo-700 border-indigo-200/80",
  FULLSTACK_WEB_MOBILE: "bg-zinc-100 text-zinc-700 border-zinc-200",
  CYBERSECURITY: "bg-[#FEF2F2] text-red-700 border-red-200/80",
  SYSTEMS_IOT: "bg-[#FFFBEB] text-amber-800 border-amber-200/80",
};

function formatShortDate(isoString) {
  if (!isoString) return "";
  return new Date(isoString).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export default function Sidebar({
  projects,
  selectedProjectId,
  onSelectProject,
  onNewAudit,
  onDeleteProject,
  onOpenCommandPalette,
  isLoading,
}) {
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  return (
    <aside className="no-print flex w-full shrink-0 flex-col border-b border-[#E4E4E7] bg-white lg:h-[calc(100vh-53px)] lg:w-[260px] lg:border-b-0 lg:border-r">
      {/* Subtle Frosted Header */}
      <div className="space-y-2.5 border-b border-[#E4E4E7] bg-white/80 p-3.5 backdrop-blur-sm">
        <button
          type="button"
          onClick={onNewAudit}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#18181B] px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-zinc-800"
        >
          <Plus className="h-3.5 w-3.5" />
          New Report Audit
        </button>

        {/* Compact Search Trigger with ⌘K shortcut badge */}
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="flex w-full items-center justify-between rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1.5 text-xs text-[#52525B] transition-colors hover:border-zinc-300 hover:bg-white hover:text-[#09090B]"
        >
          <span className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5 text-zinc-400" />
            <span>Quick search...</span>
          </span>
          <kbd className="rounded border border-[#E4E4E7] bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#52525B]">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Audit History List */}
      <div className="flex-1 overflow-y-auto p-2.5">
        <div className="mb-2 flex items-center justify-between px-1.5">
          <span className="font-mono text-[10px] font-medium uppercase tracking-wider text-[#52525B]">
            Audit History
          </span>
          <span className="font-mono text-[10px] text-zinc-400">
            {projects.length}
          </span>
        </div>

        {isLoading ? (
          <div className="space-y-2 p-1">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-14 animate-pulse rounded-lg border border-[#E4E4E7] bg-zinc-100/70"
              />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#E4E4E7] p-6 text-center">
            <FileText className="mx-auto h-5 w-5 text-zinc-300" />
            <p className="mt-2 text-xs text-[#52525B]">No audited reports yet.</p>
          </div>
        ) : (
          <div className="space-y-1.5">
            {projects.map((project, idx) => {
              const isSelected = project.id === selectedProjectId;
              const badgeClass =
                ARCHETYPE_BADGES[project.domain_archetype] ||
                "bg-zinc-100 text-zinc-700 border-zinc-200";
              const indexLabel = String(idx + 1).padStart(2, "0");

              return (
                <div
                  key={project.id}
                  className={`group relative rounded-lg border transition-colors ${
                    isSelected
                      ? "border-[#18181B] bg-[#FAFAFA]"
                      : "border-transparent bg-white hover:border-[#E4E4E7] hover:bg-[#FAFAFA]"
                  }`}
                >
                  <button
                    type="button"
                    title={project.title}
                    onClick={() => onSelectProject(project.id)}
                    className="w-full p-2.5 pr-7 text-left"
                  >
                    <div className="flex items-start gap-2">
                      <span
                        className={`mt-0.5 shrink-0 rounded px-1 py-0.5 font-mono text-[10px] font-semibold ${
                          isSelected
                            ? "bg-[#18181B] text-white"
                            : "bg-zinc-100 text-[#52525B]"
                        }`}
                      >
                        {indexLabel}
                      </span>
                      <span className="line-clamp-2 text-xs font-medium leading-snug text-[#09090B]">
                        {project.title}
                      </span>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-1.5 pl-6">
                      <span
                        className={`inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[9px] font-medium ${badgeClass}`}
                      >
                        {project.domain_archetype}
                      </span>
                      <span className="font-mono text-[10px] text-zinc-400">
                        {project.page_count}p · {formatShortDate(project.created_at)}
                      </span>
                    </div>
                  </button>

                  {confirmDeleteId === project.id ? (
                    <div className="flex items-center justify-end gap-1.5 border-t border-red-100 bg-[#FEF2F2] px-2.5 py-1.5">
                      <span className="mr-auto text-[10px] font-medium text-red-800">
                        Delete?
                      </span>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded px-1.5 py-0.5 text-[10px] font-medium text-[#52525B] hover:bg-white"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === project.id}
                        onClick={async () => {
                          setDeletingId(project.id);
                          try {
                            await onDeleteProject?.(project.id);
                          } finally {
                            setDeletingId(null);
                            setConfirmDeleteId(null);
                          }
                        }}
                        className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        {deletingId === project.id ? "..." : "Confirm"}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      title="Delete audited report"
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmDeleteId(project.id);
                      }}
                      className="absolute right-1.5 top-2 rounded p-1 text-zinc-400 opacity-0 transition-opacity hover:bg-red-50 hover:text-red-600 group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
