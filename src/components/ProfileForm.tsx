import { ChevronDown, ChevronUp, Loader2 } from "lucide-react";
import type { FormEvent } from "react";
import type { StudentProfile } from "../types/career";

interface ProfileFormProps {
  profile: StudentProfile;
  isGenerating: boolean;
  hasPlan: boolean;
  isMobileExpanded: boolean;
  errorMessage: string | null;
  onToggleMobileExpand: () => void;
  onChangeProfile: (next: StudentProfile) => void;
  onFillDemo: () => void;
  onGenerate: () => void;
}

const HOUR_PRESETS = [2, 4, 6, 8, 12];

export function ProfileForm({
  profile,
  isGenerating,
  hasPlan,
  isMobileExpanded,
  errorMessage,
  onToggleMobileExpand,
  onChangeProfile,
  onFillDemo,
  onGenerate,
}: ProfileFormProps) {
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onGenerate();
  };

  return (
    <section
      id="profile-panel"
      aria-labelledby="profile-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="profile-heading"
            className="text-lg font-bold tracking-tight text-slate-900"
          >
            Study profile
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Tailored for 3rd-year CSE internship prep
          </p>
        </div>

        <button
          type="button"
          onClick={onFillDemo}
          disabled={isGenerating}
          className="min-h-[44px] rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          Try demo profile
        </button>
      </div>

      {hasPlan && (
        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 md:hidden">
          <div className="text-xs text-slate-600 truncate pr-3">
            <span className="font-medium text-slate-800">{profile.skills || "Skills"}</span>
            <span className="mx-1.5 text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="font-mono tabular-nums">{profile.availableHours}h</span>
          </div>
          <button
            type="button"
            onClick={onToggleMobileExpand}
            aria-expanded={isMobileExpanded}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-blue-600 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{isMobileExpanded ? "Hide setup" : "Edit setup"}</span>
            {isMobileExpanded ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className={`mt-5 space-y-4 ${
          hasPlan && !isMobileExpanded ? "hidden md:block" : "block"
        }`}
      >
        <div>
          <label
            htmlFor="target-goal"
            className="block text-sm font-medium text-slate-800"
          >
            Internship goal
          </label>
          <input
            id="target-goal"
            type="text"
            value={profile.targetGoal}
            onChange={(e) =>
              onChangeProfile({ ...profile, targetGoal: e.target.value })
            }
            placeholder="e.g., Land a summer SWE internship"
            className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <div>
          <label
            htmlFor="current-skills"
            className="block text-sm font-medium text-slate-800"
          >
            Current skills
          </label>
          <input
            id="current-skills"
            type="text"
            value={profile.skills}
            onChange={(e) =>
              onChangeProfile({ ...profile, skills: e.target.value })
            }
            placeholder="e.g., C++ and basic React"
            required
            className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <div>
          <label
            htmlFor="improve-topics"
            className="block text-sm font-medium text-slate-800"
          >
            Topics to improve
          </label>
          <input
            id="improve-topics"
            type="text"
            value={profile.improveTopics}
            onChange={(e) =>
              onChangeProfile({ ...profile, improveTopics: e.target.value })
            }
            placeholder="e.g., DSA and Computer Networks"
            required
            className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="available-hours"
              className="block text-sm font-medium text-slate-800"
            >
              Time available this week
            </label>
            <span className="font-mono text-xs font-medium text-slate-500 tabular-nums">
              {Math.round((Number(profile.availableHours) || 0) * 60)} min total
            </span>
          </div>

          <div className="mt-1.5 flex items-center gap-2">
            <input
              id="available-hours"
              type="number"
              min={0.5}
              max={40}
              step={0.5}
              value={profile.availableHours}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                onChangeProfile({
                  ...profile,
                  availableHours: Number.isNaN(val) ? 0 : val,
                });
              }}
              required
              className="w-24 min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm font-mono font-semibold text-slate-900 tabular-nums focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
            <span className="text-sm text-slate-500 shrink-0">hours</span>
          </div>

          <div className="mt-2.5 grid grid-cols-5 gap-1.5" role="group" aria-label="Quick weekly hours">
            {HOUR_PRESETS.map((hrs) => {
              const active = Number(profile.availableHours) === hrs;
              return (
                <button
                  key={hrs}
                  type="button"
                  onClick={() => onChangeProfile({ ...profile, availableHours: hrs })}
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

        <button
          type="submit"
          disabled={isGenerating}
          className="mt-2 flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 active:scale-[0.99] transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          {isGenerating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Building your weekly plan...</span>
            </>
          ) : hasPlan ? (
            <span>Regenerate weekly checklist</span>
          ) : (
            <span>Generate weekly checklist</span>
          )}
        </button>
      </form>
    </section>
  );
}
