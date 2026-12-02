import { useMemo, useState } from "react";
import {
  AlertOctagon,
  Award,
  BookOpenCheck,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  Crosshair,
  FileSearch,
  Printer,
  ShieldCheck,
} from "lucide-react";

const PILLAR_TABS = [
  "All",
  "DSA",
  "DBMS",
  "OS",
  "Computer Networks",
  "Cross-Pillar",
  "Domain Tech",
  "Authorship Trap",
];

const DIFFICULTY_BADGES = {
  "Core CS": "bg-zinc-100 text-zinc-700 border-zinc-200",
  "Deep Architecture": "bg-[#EEF2FF] text-indigo-700 border-indigo-200/80",
  "Failure Scenario": "bg-[#FFFBEB] text-amber-800 border-amber-200/80",
};

const GRADE_OPTIONS = [
  {
    value: 2,
    label: "Strong +2",
    activeClass: "bg-[#18181B] text-white",
    idleClass: "text-[#52525B] hover:text-[#09090B]",
  },
  {
    value: 1,
    label: "Partial +1",
    activeClass: "bg-amber-500 text-white",
    idleClass: "text-[#52525B] hover:text-amber-800",
  },
  {
    value: 0,
    label: "Red Flag 0",
    activeClass: "bg-red-600 text-white",
    idleClass: "text-[#52525B] hover:text-red-700",
  },
];

const INITIAL_VISIBLE_COUNT = 3;

export default function VivaRubric({
  questions,
  grades = {},
  onSetGrade,
  onVerifyPage,
}) {
  const [selectedTab, setSelectedTab] = useState("All");
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COUNT);

  const countsByTab = useMemo(() => {
    const counts = { All: questions.length };
    for (const tab of PILLAR_TABS.slice(1)) {
      counts[tab] = questions.filter((q) => q.cs_pillar === tab).length;
    }
    return counts;
  }, [questions]);

  const filteredQuestions = useMemo(() => {
    if (selectedTab === "All") return questions;
    return questions.filter((q) => q.cs_pillar === selectedTab);
  }, [questions, selectedTab]);

  const vivaTally = useMemo(() => {
    const maxScore = questions.length * 2;
    let earned = 0;
    let gradedCount = 0;
    for (const q of questions) {
      if (grades[q.id] !== undefined) {
        earned += grades[q.id];
        gradedCount += 1;
      }
    }
    const pct = maxScore > 0 ? Math.round((earned / maxScore) * 100) : 0;
    return { earned, maxScore, gradedCount, total: questions.length, pct };
  }, [questions, grades]);

  const allExpanded =
    filteredQuestions.length > 0 &&
    filteredQuestions.every((q) => expandedIds.has(q.id));

  const toggleCard = (id) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleAll = () => {
    if (allExpanded) {
      setExpandedIds(new Set());
    } else {
      setExpandedIds(new Set(filteredQuestions.map((q) => q.id)));
    }
  };

  return (
    <section id="viva-rubric" className="scroll-mt-14 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="font-display text-sm font-bold text-[#09090B]">
              Targeted Viva &amp; Technical Evaluation Rubric ({questions.length})
            </h3>

            {/* Live Viva Score Counter (prints cleanly on A4 sheet) */}
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-3 py-0.5 font-mono text-[11px] font-semibold text-[#09090B]">
              <Award className="h-3.5 w-3.5 text-[#52525B]" />
              {vivaTally.earned} / {vivaTally.maxScore} pts · {vivaTally.pct}%
              <span className="text-zinc-400">
                ({vivaTally.gradedCount}/{vivaTally.total})
              </span>
            </span>
          </div>
          <p className="text-xs text-[#52525B]">
            Citation-grounded oral defense &amp; architectural trade-off probes
          </p>
        </div>

        {/* Action Toolbar */}
        <div className="no-print flex items-center gap-2">
          <button
            type="button"
            onClick={toggleAll}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs font-medium text-[#09090B] transition-colors hover:bg-zinc-50"
          >
            <ChevronsDownUp className="h-3.5 w-3.5" />
            {allExpanded ? "Collapse All" : "Expand All"}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-zinc-800"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Dossier
          </button>
        </div>
      </div>

      {/* Pillar Filter Tabs */}
      <div className="no-print flex flex-wrap gap-1.5">
        {PILLAR_TABS.map((tab) => {
          const isActive = selectedTab === tab;
          const count = countsByTab[tab] ?? 0;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setSelectedTab(tab);
                setVisibleCount(INITIAL_VISIBLE_COUNT);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                isActive
                  ? "border-[#18181B] bg-[#18181B] text-white"
                  : "border-[#E4E4E7] bg-white text-[#52525B] hover:border-zinc-300 hover:text-[#09090B]"
              }`}
            >
              <span>{tab}</span>
              <span
                className={`font-mono text-[10px] ${
                  isActive ? "text-zinc-300" : "text-zinc-400"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tactile Question Rubric Cards */}
      <div className="space-y-3">
        {filteredQuestions.map((q, index) => {
          const isExpanded = expandedIds.has(q.id);
          const diffBadge =
            DIFFICULTY_BADGES[q.difficulty] ||
            "bg-zinc-100 text-zinc-700 border-zinc-200";
          const currentGrade = grades[q.id];
          const qNum = `Q${String(index + 1).padStart(2, "0")}`;

          return (
            <div
              key={q.id}
              className={`print-card overflow-hidden rounded-xl border border-[#E4E4E7] bg-white ${
                index >= visibleCount ? "hidden print-only" : ""
              }`}
            >
              {/* Header Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E7] bg-[#FAFAFA] px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-xs font-bold text-[#09090B]">
                    {qNum}
                  </span>
                  <span className="rounded border border-[#E4E4E7] bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-[#09090B]">
                    {q.cs_pillar}
                  </span>
                  <span
                    className={`rounded border px-2 py-0.5 font-mono text-[10px] font-medium ${diffBadge}`}
                  >
                    {q.difficulty}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded border border-emerald-200/80 bg-[#ECFDF5] px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-800">
                    <ShieldCheck className="h-3 w-3" />
                    {q.critic_score}/10
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    title="Click to verify source page excerpt"
                    onClick={(e) => {
                      e.stopPropagation();
                      onVerifyPage?.(q.report_anchor, q.question);
                    }}
                    className="inline-flex items-center gap-1 rounded border border-[#E4E4E7] bg-white px-2 py-0.5 font-mono text-[10px] font-medium text-[#52525B] transition-colors hover:border-zinc-400 hover:text-[#09090B]"
                  >
                    <FileSearch className="h-3 w-3 shrink-0" />
                    <span>{q.report_anchor}</span>
                  </button>

                  {currentGrade !== undefined && (
                    <span className="rounded border border-[#E4E4E7] bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-[#09090B]">
                      {currentGrade === 2
                        ? "Strong (+2)"
                        : currentGrade === 1
                          ? "Partial (+1)"
                          : "Red Flag (0)"}
                    </span>
                  )}
                </div>
              </div>

              {/* Question Body + Segmented Grading Pill */}
              <div className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => toggleCard(q.id)}
                    className="flex-1 text-left"
                  >
                    <p className="font-display text-sm font-semibold leading-snug text-[#09090B]">
                      {q.question}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleCard(q.id)}
                    aria-label="Toggle question rubric"
                    className="no-print shrink-0 rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-[#09090B]"
                  >
                    {isExpanded ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                  </button>
                </div>

                {/* Sleek Segmented Grading Pill */}
                <div className="no-print mt-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#52525B]">
                    Live Evaluation
                  </span>
                  <div className="inline-flex rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-0.5">
                    {GRADE_OPTIONS.map((opt) => {
                      const isSelected = currentGrade === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() =>
                            onSetGrade?.(q.id, isSelected ? undefined : opt.value)
                          }
                          className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                            isSelected ? opt.activeClass : opt.idleClass
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Accordion Drawers */}
              <div
                className={`border-t border-[#E4E4E7] bg-[#FAFAFA] p-4 print-expand ${
                  isExpanded ? "block" : "hidden"
                }`}
              >
                <div className="grid gap-3 md:grid-cols-3">
                  <div className="rounded-lg border border-[#E4E4E7] border-l-2 border-l-emerald-600 bg-white p-3.5">
                    <h5 className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-800">
                      <BookOpenCheck className="h-3.5 w-3.5 text-emerald-600" />
                      Engineering Benchmark Answer
                    </h5>
                    <p className="text-xs leading-relaxed text-[#09090B]">
                      {q.ideal_answer}
                    </p>
                  </div>

                  <div className="rounded-lg border border-[#E4E4E7] border-l-2 border-l-red-600 bg-white p-3.5">
                    <h5 className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-red-800">
                      <AlertOctagon className="h-3.5 w-3.5 text-red-600" />
                      Candidate Red-Flag
                    </h5>
                    <p className="text-xs leading-relaxed text-[#09090B]">
                      {q.red_flag_answer}
                    </p>
                  </div>

                  <div className="rounded-lg border border-[#E4E4E7] border-l-2 border-l-amber-500 bg-white p-3.5">
                    <h5 className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-900">
                      <Crosshair className="h-3.5 w-3.5 text-amber-600" />
                      Follow-Up Counter-Trap
                    </h5>
                    <p className="text-xs leading-relaxed text-[#09090B]">
                      {q.follow_up_trap}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Progressive Disclosure Footer (View More / Load All) */}
      {filteredQuestions.length > INITIAL_VISIBLE_COUNT && (
        <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4E4E7] bg-white px-4 py-3">
          <span className="font-mono text-xs text-[#52525B]">
            Showing {Math.min(visibleCount, filteredQuestions.length)} of{" "}
            {filteredQuestions.length} questions
          </span>

          <div className="flex items-center gap-2">
            {visibleCount < filteredQuestions.length ? (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setVisibleCount((prev) =>
                      Math.min(filteredQuestions.length, prev + 4)
                    )
                  }
                  className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-1.5 text-xs font-medium text-[#09090B] transition-colors hover:bg-zinc-100"
                >
                  View{" "}
                  {Math.min(4, filteredQuestions.length - visibleCount)} more
                </button>
                <button
                  type="button"
                  onClick={() => setVisibleCount(filteredQuestions.length)}
                  className="rounded-lg bg-[#18181B] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-zinc-800"
                >
                  Load all ({filteredQuestions.length})
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setVisibleCount(INITIAL_VISIBLE_COUNT)}
                className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-1.5 text-xs font-medium text-[#52525B] transition-colors hover:text-[#09090B]"
              >
                Show fewer
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
