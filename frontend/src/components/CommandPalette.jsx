import { useEffect, useMemo, useRef, useState } from "react";
import {
  CornerDownLeft,
  Cpu,
  FileText,
  Plus,
  Printer,
  Search,
} from "lucide-react";

const PILLAR_TARGETS = [
  { label: "DSA (Data Structures & Algorithms)", index: 0 },
  { label: "DBMS (Data Modeling, Storage & Pipelines)", index: 1 },
  { label: "OS (Processes, Threads, Concurrency & Memory)", index: 2 },
  { label: "Computer Networks (Protocols, I/O, Latency & APIs)", index: 3 },
  { label: "Domain & Security Architecture", index: 4 },
];

export default function CommandPalette({
  isOpen,
  onClose,
  projects,
  hasActiveAudit,
  onSelectProject,
  onJumpToPillar,
  onPrintDossier,
  onNewAudit,
}) {
  const inputRef = useRef(null);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [];

    // Actions
    if (hasActiveAudit) {
      list.push({
        id: "action-print",
        group: "Actions",
        label: "Print / Export Full Dossier",
        meta: "A4 Sheet",
        icon: Printer,
        run: () => onPrintDossier?.(),
      });
    }
    list.push({
      id: "action-new",
      group: "Actions",
      label: "New Report Audit",
      meta: "Upload PDF",
      icon: Plus,
      run: () => onNewAudit?.(),
    });

    // CS Pillars (when an audit is open)
    if (hasActiveAudit) {
      for (const p of PILLAR_TARGETS) {
        list.push({
          id: `pillar-${p.index}`,
          group: "Jump to CS Pillar",
          label: p.label,
          meta: "X-Ray",
          icon: Cpu,
          run: () => onJumpToPillar?.(p.index),
        });
      }
    }

    // Audited Reports
    for (const proj of projects) {
      list.push({
        id: `proj-${proj.id}`,
        group: "Audited Reports",
        label: proj.title,
        meta: `${proj.domain_archetype} · ${proj.page_count}p`,
        icon: FileText,
        run: () => onSelectProject?.(proj.id),
      });
    }

    if (!q) return list;
    return list.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.meta.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [
    query,
    projects,
    hasActiveAudit,
    onPrintDossier,
    onNewAudit,
    onJumpToPillar,
    onSelectProject,
  ]);

  if (!isOpen) return null;

  const safeIndex = Math.min(activeIndex, Math.max(0, items.length - 1));

  const handleKeyDown = (e) => {
    if (e.key === "Escape") {
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        items.length ? (prev - 1 + items.length) % items.length : 0
      );
    } else if (e.key === "Enter" && items[safeIndex]) {
      e.preventDefault();
      items[safeIndex].run();
      onClose();
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-start justify-center bg-zinc-950/35 px-4 pt-20 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-xl border border-[#E4E4E7] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-2.5 border-b border-[#E4E4E7] px-4 py-3">
          <Search className="h-4 w-4 text-zinc-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Search audited reports, jump to CS pillar, or run action..."
            className="flex-1 bg-transparent text-xs text-[#09090B] placeholder:text-zinc-400 focus:outline-none"
          />
          <kbd className="rounded border border-[#E4E4E7] bg-[#FAFAFA] px-1.5 py-0.5 font-mono text-[10px] text-[#52525B]">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {items.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#52525B]">
              No matching reports, pillars, or actions.
            </p>
          ) : (
            items.map((item, idx) => {
              const Icon = item.icon;
              const isActive = idx === safeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    item.run();
                    onClose();
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                    isActive
                      ? "bg-[#18181B] text-white"
                      : "text-[#09090B] hover:bg-zinc-100"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isActive ? "text-zinc-300" : "text-zinc-400"
                      }`}
                    />
                    <span className="truncate font-medium">{item.label}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`font-mono text-[10px] ${
                        isActive ? "text-zinc-300" : "text-[#52525B]"
                      }`}
                    >
                      {item.meta}
                    </span>
                    {isActive && <CornerDownLeft className="h-3 w-3 text-zinc-400" />}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
