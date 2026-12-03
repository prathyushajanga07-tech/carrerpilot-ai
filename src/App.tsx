import { useEffect, useState } from "react";
import { ChecklistWorkspace } from "./components/ChecklistWorkspace";
import { Header } from "./components/Header";
import { ProfileForm } from "./components/ProfileForm";
import { ReplanSheet } from "./components/ReplanSheet";
import {
  DEMO_PROFILE,
  EMPTY_PROFILE,
  type PlanTask,
  type StudentProfile,
  type TaskFilter,
  type WeeklyPlanState,
} from "./types/career";
import { parseJsonApiResponse } from "./utils/api";
import { loadSavedPlan, savePlanToStorage } from "./utils/storage";

export default function App() {
  const [initialSaved] = useState<WeeklyPlanState | null>(() => loadSavedPlan());

  const [profile, setProfile] = useState<StudentProfile>(
    initialSaved?.profile ?? EMPTY_PROFILE
  );
  const [plan, setPlan] = useState<WeeklyPlanState | null>(initialSaved);
  const [filter, setFilter] = useState<TaskFilter>("all");
  const [isMobileProfileExpanded, setIsMobileProfileExpanded] = useState<boolean>(
    !initialSaved
  );

  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);

  const [isReplanOpen, setIsReplanOpen] = useState(false);
  const [isReplanning, setIsReplanning] = useState(false);
  const [replanError, setReplanError] = useState<string | null>(null);

  useEffect(() => {
    savePlanToStorage(plan);
  }, [plan]);

  const jumpToSection = (sectionId: string) => {
    if (sectionId === "profile-panel") {
      setIsMobileProfileExpanded(true);
    }
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleFillDemo = () => {
    setProfile({ ...DEMO_PROFILE });
    setGenerateError(null);
    setIsMobileProfileExpanded(true);
  };

  const generatePlan = async (targetProfile: StudentProfile) => {
    const cleanSkills = targetProfile.skills.trim();
    const cleanTopics = targetProfile.improveTopics.trim();
    const hours = Number(targetProfile.availableHours);

    if (!cleanSkills || !cleanTopics) {
      setGenerateError("Enter both your current skills and topics to improve.");
      setIsMobileProfileExpanded(true);
      return;
    }

    if (!Number.isFinite(hours) || hours < 0.5 || hours > 40) {
      setGenerateError("Weekly study time must be between 0.5 and 40 hours.");
      setIsMobileProfileExpanded(true);
      return;
    }

    setGenerateError(null);
    setIsGenerating(true);

    try {
      const response = await fetch("/api/plan/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetGoal: targetProfile.targetGoal.trim(),
          skills: cleanSkills,
          improveTopics: cleanTopics,
          availableHours: hours,
        }),
      });

      const data = await parseJsonApiResponse<{
        weekFocus?: string;
        tasks?: PlanTask[];
      }>(response, "Unable to generate weekly checklist.");

      if (!Array.isArray(data.tasks)) {
        throw new Error("Unable to generate weekly checklist.");
      }

      const nextPlan: WeeklyPlanState = {
        profile: { ...targetProfile },
        weekFocus: data.weekFocus || "",
        tasks: data.tasks,
        replanExplanation: null,
        lastUpdatedAt: new Date().toISOString(),
      };

      setPlan(nextPlan);
      setFilter("all");
      setIsMobileProfileExpanded(false);
    } catch (err) {
      setGenerateError(
        err instanceof Error ? err.message : "Failed to generate weekly checklist."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleTryDemoAndGenerate = () => {
    const demo = { ...DEMO_PROFILE };
    setProfile(demo);
    void generatePlan(demo);
  };

  const handleToggleTask = (taskId: string) => {
    setPlan((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        tasks: prev.tasks.map((task) =>
          task.id === taskId ? { ...task, completed: !task.completed } : task
        ),
        lastUpdatedAt: new Date().toISOString(),
      };
    });
  };

  const handleSubmitReplan = async (remainingHours: number) => {
    if (!plan) return;

    if (!Number.isFinite(remainingHours) || remainingHours < 0.25 || remainingHours > 40) {
      setReplanError("Remaining time must be between 0.25 and 40 hours.");
      return;
    }

    const completedTasks = plan.tasks.filter((t) => t.completed);
    const unfinishedTasks = plan.tasks.filter((t) => !t.completed);

    if (unfinishedTasks.length === 0) {
      setReplanError("All tasks are already completed.");
      return;
    }

    setReplanError(null);
    setIsReplanning(true);

    try {
      const response = await fetch("/api/plan/replan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile: plan.profile,
          completedTasks,
          unfinishedTasks,
          remainingHours,
        }),
      });

      const data = await parseJsonApiResponse<{
        changeSummary?: string;
        revisedTasks?: PlanTask[];
      }>(response, "Unable to replan your week.");

      if (!Array.isArray(data.revisedTasks)) {
        throw new Error("Unable to replan your week.");
      }

      setPlan({
        ...plan,
        tasks: [...completedTasks, ...data.revisedTasks],
        replanExplanation:
          data.changeSummary?.trim() ||
          `Revised your unfinished tasks to fit within ${remainingHours} hours.`,
        lastUpdatedAt: new Date().toISOString(),
      });
      setFilter("all");
      setIsReplanOpen(false);
    } catch (err) {
      setReplanError(
        err instanceof Error ? err.message : "Failed to replan remaining tasks."
      );
    } finally {
      setIsReplanning(false);
    }
  };

  const handleResetPlan = () => {
    setPlan(null);
    setFilter("all");
    setGenerateError(null);
    setIsMobileProfileExpanded(true);
  };

  const completedTasks = plan?.tasks.filter((t) => t.completed) ?? [];
  const unfinishedTasks = plan?.tasks.filter((t) => !t.completed) ?? [];

  return (
    <div id="top" className="min-h-screen bg-slate-50 text-slate-900">
      <Header
        hasPlan={Boolean(plan)}
        hasUnfinishedTasks={unfinishedTasks.length > 0}
        onJumpToSection={jumpToSection}
        onOpenReplan={() => {
          setReplanError(null);
          setIsReplanOpen(true);
        }}
        onTryDemo={() => {
          handleFillDemo();
          jumpToSection("profile-panel");
        }}
      />

      <main className="mx-auto max-w-6xl px-4 sm:px-6 pt-6 sm:pt-8 pb-16">
        <div className="mb-6 sm:mb-8 max-w-2xl">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
            Weekly internship prep built around your real schedule.
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-600">
            Plan concrete CSE practice tasks that fit your week, track progress in browser storage, and replan anytime your schedule shrinks.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          <div className="lg:col-span-5">
            <ProfileForm
              profile={profile}
              isGenerating={isGenerating}
              hasPlan={Boolean(plan)}
              isMobileExpanded={isMobileProfileExpanded}
              errorMessage={generateError}
              onToggleMobileExpand={() =>
                setIsMobileProfileExpanded((prev) => !prev)
              }
              onChangeProfile={setProfile}
              onFillDemo={handleFillDemo}
              onGenerate={() => void generatePlan(profile)}
            />
          </div>

          <div className="lg:col-span-7">
            <ChecklistWorkspace
              plan={plan}
              filter={filter}
              isGenerating={isGenerating}
              onChangeFilter={setFilter}
              onToggleTask={handleToggleTask}
              onOpenReplan={() => {
                setReplanError(null);
                setIsReplanOpen(true);
              }}
              onTryDemoAndGenerate={handleTryDemoAndGenerate}
              onResetPlan={handleResetPlan}
            />
          </div>
        </div>
      </main>

      <ReplanSheet
        isOpen={isReplanOpen}
        completedCount={completedTasks.length}
        unfinishedTasks={unfinishedTasks}
        isReplanning={isReplanning}
        errorMessage={replanError}
        onClose={() => setIsReplanOpen(false)}
        onSubmitReplan={(hrs) => void handleSubmitReplan(hrs)}
      />
    </div>
  );
}
