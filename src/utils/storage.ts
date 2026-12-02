import type { WeeklyPlanState } from "../types/career";

const STORAGE_KEY = "careeros_weekly_plan_v1";

export function loadSavedPlan(): WeeklyPlanState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WeeklyPlanState>;
    if (!parsed || !parsed.profile || !Array.isArray(parsed.tasks)) {
      return null;
    }
    return {
      profile: {
        targetGoal: String(parsed.profile.targetGoal ?? ""),
        skills: String(parsed.profile.skills ?? ""),
        improveTopics: String(parsed.profile.improveTopics ?? ""),
        availableHours: Number(parsed.profile.availableHours) || 4,
      },
      weekFocus: String(parsed.weekFocus ?? ""),
      tasks: parsed.tasks.map((t, index) => ({
        id: String(t.id ?? `task-${index}`),
        title: String(t.title ?? ""),
        action: String(t.action ?? ""),
        focusArea: String(t.focusArea ?? "Prep"),
        durationMinutes: Math.max(5, Number(t.durationMinutes) || 30),
        completed: Boolean(t.completed),
      })),
      replanExplanation:
        typeof parsed.replanExplanation === "string" && parsed.replanExplanation.trim()
          ? parsed.replanExplanation.trim()
          : null,
      lastUpdatedAt: String(parsed.lastUpdatedAt ?? new Date().toISOString()),
    };
  } catch {
    return null;
  }
}

export function savePlanToStorage(state: WeeklyPlanState | null): void {
  try {
    if (!state) {
      window.localStorage.removeItem(STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function formatDuration(minutes: number): string {
  const clean = Math.max(0, Math.round(minutes));
  if (clean < 60) {
    return `${clean} min`;
  }
  const hrs = Math.floor(clean / 60);
  const mins = clean % 60;
  if (mins === 0) {
    return `${hrs} hr${hrs > 1 ? "s" : ""}`;
  }
  return `${hrs}h ${mins}m`;
}
