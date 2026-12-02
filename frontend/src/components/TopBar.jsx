import { Cpu, GraduationCap, Layers, ShieldCheck } from "lucide-react";

export default function TopBar({ mode, onModeChange, hasByokKey, onOpenEngineModal }) {
  return (
    <header className="no-print sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E4E7] bg-white/85 px-5 py-2.5 backdrop-blur-md">
      <div className="flex items-center gap-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#18181B] text-white">
          <GraduationCap className="h-4 w-4" />
        </div>
        <div>
          <h1 className="font-display text-sm font-bold tracking-tight text-[#09090B]">
            CS Project Deep Auditor
          </h1>
          <p className="text-[11px] text-[#52525B]">
            Multi-Agent Architectural X-Ray &amp; Viva Rubric Engine
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        {/* Mode Switcher Pill */}
        <div
          className="inline-flex rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-0.5"
          role="group"
          aria-label="Evaluation Mode"
        >
          <button
            type="button"
            onClick={() => onModeChange("VIVA")}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-all ${
              mode === "VIVA"
                ? "bg-[#18181B] text-white"
                : "text-[#52525B] hover:text-[#09090B]"
            }`}
          >
            <GraduationCap className="h-3.5 w-3.5" />
            Academic Viva
          </button>
          <button
            type="button"
            onClick={() => onModeChange("ARCHITECTURE")}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-all ${
              mode === "ARCHITECTURE"
                ? "bg-[#18181B] text-white"
                : "text-[#52525B] hover:text-[#09090B]"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Architecture Review
          </button>
        </div>

        {/* Model Engine Modal Trigger */}
        <button
          type="button"
          onClick={onOpenEngineModal}
          className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 font-mono text-[11px] font-medium transition-colors ${
            hasByokKey
              ? "border-emerald-200 bg-[#ECFDF5] text-emerald-800 hover:bg-emerald-100/70"
              : "border-[#E4E4E7] bg-white text-[#09090B] hover:bg-zinc-50"
          }`}
        >
          {hasByokKey ? (
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
          ) : (
            <Cpu className="h-3.5 w-3.5 text-[#52525B]" />
          )}
          <span>{hasByokKey ? "BYOK · Claude" : "Free · Gemini + Groq"}</span>
        </button>
      </div>
    </header>
  );
}
