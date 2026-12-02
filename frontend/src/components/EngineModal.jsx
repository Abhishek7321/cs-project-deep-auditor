import { useState } from "react";
import { Cpu, KeyRound, ShieldCheck, Trash2, X } from "lucide-react";

export default function EngineModal({
  isOpen,
  onClose,
  anthropicKey,
  onSaveKey,
  onClearKey,
}) {
  const [draftKey, setDraftKey] = useState(anthropicKey || "");

  if (!isOpen) return null;

  const handleSave = (e) => {
    e.preventDefault();
    onSaveKey(draftKey.trim());
    onClose();
  };

  const handleClear = () => {
    setDraftKey("");
    onClearKey();
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Cpu className="h-5 w-5 text-blue-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              Model Engine Configuration
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4 p-5">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Active Routing Mode
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  anthropicKey
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-blue-100 text-blue-800"
                }`}
              >
                {anthropicKey ? (
                  <>
                    <ShieldCheck className="h-3 w-3" /> BYOK Claude API
                  </>
                ) : (
                  "Free Multi-Agent (Gemini + Groq)"
                )}
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              {anthropicKey
                ? "Your Anthropic key is stored in sessionStorage only and sent per-request via the x-anthropic-key header."
                : "Default mode routes native PDF blueprint extraction to Gemini (with automatic failover) and parallel CS X-Ray / Inquisitor synthesis across Groq + Gemini."}
            </p>
          </div>

          <div>
            <label
              htmlFor="anthropic-key-input"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-700"
            >
              <KeyRound className="h-3.5 w-3.5 text-slate-500" />
              Optional Anthropic API Key (BYOK)
            </label>
            <input
              id="anthropic-key-input"
              type="password"
              value={draftKey}
              onChange={(e) => setDraftKey(e.target.value)}
              placeholder="sk-ant-api03-..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Leave blank to use Free Multi-Agent Mode. Key is cleared when your browser tab closes.
            </p>
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={handleClear}
              disabled={!anthropicKey && !draftKey}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Key
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
              >
                Apply Engine
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
