import { CalendarClock, Check, RotateCcw } from "lucide-react";
import type { TaskFilter, WeeklyPlanState } from "../types/career";
import { formatDuration } from "../utils/storage";

interface ChecklistWorkspaceProps {
  plan: WeeklyPlanState | null;
  filter: TaskFilter;
  isGenerating: boolean;
  onChangeFilter: (filter: TaskFilter) => void;
  onToggleTask: (taskId: string) => void;
  onOpenReplan: () => void;
  onTryDemoAndGenerate: () => void;
  onResetPlan: () => void;
}

export function ChecklistWorkspace({
  plan,
  filter,
  isGenerating,
  onChangeFilter,
  onToggleTask,
  onOpenReplan,
  onTryDemoAndGenerate,
  onResetPlan,
}: ChecklistWorkspaceProps) {
  if (isGenerating && !plan) {
    return (
      <section
        id="checklist-panel"
        aria-label="Generating weekly checklist"
        className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
      >
        <div className="space-y-2">
          <div className="h-6 w-48 rounded-md bg-slate-200 animate-pulse" />
          <div className="h-4 w-72 max-w-full rounded-md bg-slate-100 animate-pulse" />
        </div>
        <div className="mt-6 divide-y divide-slate-100">
          {[1, 2, 3, 4].map((idx) => (
            <div key={idx} className="py-4 flex items-start gap-3.5">
              <div className="mt-0.5 h-6 w-6 rounded-md bg-slate-200 animate-pulse shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-3/4 rounded bg-slate-200 animate-pulse" />
                <div className="h-3.5 w-full rounded bg-slate-100 animate-pulse" />
                <div className="h-3 w-32 rounded bg-slate-100 animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (!plan) {
    return (
      <section
        id="checklist-panel"
        aria-labelledby="empty-checklist-heading"
        className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 flex flex-col justify-between"
      >
        <div>
          <p className="text-xs font-semibold text-blue-600">Weekly study plan</p>
          <h2
            id="empty-checklist-heading"
            className="mt-2 text-2xl font-bold tracking-tight text-slate-900 text-balance"
          >
            Turn your study hours into concrete internship prep.
          </h2>
          <p className="mt-3 text-sm sm:text-base leading-relaxed text-slate-600 max-w-prose">
            Enter your current skills, the CS topics you want to sharpen, and how many hours you have this week. CareerOS builds a realistic checklist with exact actions and durations saved right in your browser.
          </p>

          <div className="mt-6 border-t border-slate-100 pt-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div>
              <p className="font-semibold text-slate-900">1. Set your budget</p>
              <p className="mt-1 text-slate-500">
                Match tasks strictly to the hours you actually have free.
              </p>
            </div>
            <div>
              <p className="font-semibold text-slate-900">2. Execute &amp; check off</p>
              <p className="mt-1 text-slate-500">
                Every item lists what to solve, trace, or build plus its duration.
              </p>
            </div>
            <div>
              <p className="font-semibold text-slate-900">3. Replan mid-week</p>
              <p className="mt-1 text-slate-500">
                Behind on time? Re-fit remaining tasks without losing progress.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onTryDemoAndGenerate}
            className="min-h-[48px] rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            Load demo profile &amp; generate
          </button>
        </div>
      </section>
    );
  }

  const totalTasks = plan.tasks.length;
  const completedTasks = plan.tasks.filter((t) => t.completed);
  const unfinishedTasks = plan.tasks.filter((t) => !t.completed);

  const totalMinutes = plan.tasks.reduce((sum, t) => sum + t.durationMinutes, 0);
  const completedMinutes = completedTasks.reduce(
    (sum, t) => sum + t.durationMinutes,
    0
  );
  const remainingMinutes = totalMinutes - completedMinutes;
  const progressPercent =
    totalMinutes > 0 ? Math.round((completedMinutes / totalMinutes) * 100) : 0;

  const filteredTasks = plan.tasks.filter((task) => {
    if (filter === "remaining") return !task.completed;
    if (filter === "completed") return task.completed;
    return true;
  });

  return (
    <section
      id="checklist-panel"
      aria-labelledby="checklist-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="min-w-0">
          <h2
            id="checklist-heading"
            className="text-xl font-bold tracking-tight text-slate-900"
          >
            This week&apos;s checklist
          </h2>
          {plan.weekFocus && (
            <p className="mt-1 text-sm text-slate-600 leading-relaxed">
              {plan.weekFocus}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenReplan}
            disabled={unfinishedTasks.length === 0 || isGenerating}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-slate-800 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            <CalendarClock className="h-4 w-4" aria-hidden="true" />
            <span>Replan my week</span>
          </button>

          <button
            type="button"
            onClick={onResetPlan}
            title="Clear saved plan"
            aria-label="Clear saved plan"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Tabular Progress Summary */}
      <div className="mt-5 border-t border-b border-slate-100 py-4">
        <div className="grid grid-cols-3 gap-4">
          <div>
            <p className="text-xs text-slate-500">Tasks done</p>
            <p className="mt-0.5 font-mono text-base sm:text-lg font-semibold text-slate-900 tabular-nums">
              {completedTasks.length} / {totalTasks}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Time completed</p>
            <p className="mt-0.5 font-mono text-base sm:text-lg font-semibold text-slate-900 tabular-nums">
              {formatDuration(completedMinutes)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Time left</p>
            <p className="mt-0.5 font-mono text-base sm:text-lg font-semibold text-blue-600 tabular-nums">
              {formatDuration(remainingMinutes)}
            </p>
          </div>
        </div>

        <div
          className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100"
          role="progressbar"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Weekly study completion"
        >
          <div
            className="h-full rounded-full bg-blue-600 transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* One-sentence Replan Explanation */}
      {plan.replanExplanation && (
        <div
          role="status"
          className="mt-4 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3"
        >
          <p className="text-xs font-semibold text-blue-700">What changed</p>
          <p className="mt-0.5 text-sm text-slate-800 leading-relaxed">
            {plan.replanExplanation}
          </p>
        </div>
      )}

      {/* Segmented Filter Tabs */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 rounded-xl bg-slate-100 p-1"
          role="tablist"
          aria-label="Filter weekly tasks"
        >
          {(
            [
              { id: "all", label: `All (${totalTasks})` },
              { id: "remaining", label: `To do (${unfinishedTasks.length})` },
              { id: "completed", label: `Done (${completedTasks.length})` },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeFilter(tab.id)}
                className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  active
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <p className="text-xs font-mono text-slate-500 tabular-nums">
          Total planned: {formatDuration(totalMinutes)}
        </p>
      </div>

      {/* Task List */}
      {filteredTasks.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-slate-200 py-8 px-4 text-center">
          <p className="text-sm font-medium text-slate-700">
            {filter === "remaining"
              ? "All tasks for this week are checked off."
              : "No completed tasks yet—tap a task once you finish it."}
          </p>
        </div>
      ) : (
        <ul className="mt-3 divide-y divide-slate-200/80" aria-label="Weekly tasks">
          {filteredTasks.map((task) => (
            <li key={task.id}>
              <button
                type="button"
                role="checkbox"
                aria-checked={task.completed}
                onClick={() => onToggleTask(task.id)}
                className="group flex w-full min-h-[64px] items-start gap-3 py-4 text-left transition-colors hover:bg-slate-50/70 -mx-2 px-2 rounded-xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <span
                  aria-hidden="true"
                  className="flex h-11 w-11 shrink-0 items-center justify-center -mt-2 -ml-2"
                >
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-md border transition-colors ${
                      task.completed
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-slate-300 bg-white group-hover:border-blue-500"
                    }`}
                  >
                    {task.completed && <Check className="h-4 w-4 stroke-[2.5]" />}
                  </span>
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <span
                      className={`font-display text-base font-semibold leading-snug ${
                        task.completed
                          ? "text-slate-400 line-through"
                          : "text-slate-900"
                      }`}
                    >
                      {task.title}
                    </span>
                    <span className="font-mono text-xs font-medium text-slate-500 tabular-nums shrink-0">
                      {formatDuration(task.durationMinutes)}
                    </span>
                  </div>

                  <p
                    className={`mt-1 text-sm leading-relaxed ${
                      task.completed ? "text-slate-400" : "text-slate-600"
                    }`}
                  >
                    {task.action}
                  </p>

                  <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-500">
                    <span>{task.focusArea}</span>
                    <span aria-hidden="true">·</span>
                    <span>{task.completed ? "Completed" : "Planned"}</span>
                  </div>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
