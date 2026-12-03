import { Loader2, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import type { PlanTask } from "../types/career";
import { formatDuration } from "../utils/storage";

interface ReplanSheetProps {
  isOpen: boolean;
  completedCount: number;
  unfinishedTasks: PlanTask[];
  isReplanning: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmitReplan: (remainingHours: number) => void;
}

const REMAINING_PRESETS = [0.5, 1, 1.5, 2, 3];

export function ReplanSheet({
  isOpen,
  completedCount,
  unfinishedTasks,
  isReplanning,
  errorMessage,
  onClose,
  onSubmitReplan,
}: ReplanSheetProps) {
  const currentUnfinishedMinutes = unfinishedTasks.reduce(
    (sum, t) => sum + t.durationMinutes,
    0
  );

  const [remainingHours, setRemainingHours] = useState<number>(1.5);

  useEffect(() => {
    if (isOpen) {
      const suggested = Math.max(
        0.5,
        Math.round(((currentUnfinishedMinutes / 60) * 0.6) * 2) / 2
      );
      setRemainingHours(suggested);
    }
  }, [isOpen, currentUnfinishedMinutes]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isReplanning) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isReplanning, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmitReplan(remainingHours);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/45 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="replan-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isReplanning) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-lg rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-xl p-5 sm:p-6">
        <div
          className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden"
          aria-hidden="true"
        />

        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="replan-dialog-title"
              className="text-lg font-bold tracking-tight text-slate-900"
            >
              Replan my week
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Enter how much study time you have left. Completed tasks stay checked, and unfinished tasks adapt to fit.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isReplanning}
            aria-label="Close replan modal"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors shrink-0 cursor-pointer disabled:opacity-40"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs sm:text-sm text-slate-700 space-y-1">
          <p>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {completedCount}
            </span>{" "}
            completed {completedCount === 1 ? "task stays" : "tasks stay"} checked.
          </p>
          <p>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {unfinishedTasks.length}
            </span>{" "}
            unfinished {unfinishedTasks.length === 1 ? "task" : "tasks"} (currently{" "}
            <span className="font-mono font-semibold tabular-nums">
              {formatDuration(currentUnfinishedMinutes)}
            </span>
            ) will be revised.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="remaining-hours-input"
                className="block text-sm font-medium text-slate-800"
              >
                Time left this week
              </label>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {Math.round((Number(remainingHours) || 0) * 60)} min
              </span>
            </div>

            <div className="mt-1.5 flex items-center gap-2">
              <input
                id="remaining-hours-input"
                type="number"
                min={0.25}
                max={40}
                step={0.25}
                value={remainingHours}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setRemainingHours(Number.isNaN(val) ? 0 : val);
                }}
                required
                className="w-28 min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-sm font-mono font-semibold text-slate-900 tabular-nums focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
              <span className="text-sm text-slate-500">hours remaining</span>
            </div>

            <div
              className="mt-2.5 grid grid-cols-5 gap-1.5"
              role="group"
              aria-label="Quick remaining hours"
            >
              {REMAINING_PRESETS.map((hrs) => {
                const active = Number(remainingHours) === hrs;
                return (
                  <button
                    key={hrs}
                    type="button"
                    onClick={() => setRemainingHours(hrs)}
                    className={`min-h-[40px] rounded-lg border text-xs font-mono font-medium tabular-nums transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                      active
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {hrs}h
                  </button>
                );
              })}
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
            >
              {errorMessage}
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isReplanning}
              className="min-h-[48px] rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isReplanning}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 active:scale-[0.99] transition-all cursor-pointer whitespace-nowrap disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              {isReplanning ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Replanning remaining tasks...</span>
                </>
              ) : (
                <span>
                  {errorMessage ? "Retry update remaining tasks" : "Update remaining tasks"}
                </span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
