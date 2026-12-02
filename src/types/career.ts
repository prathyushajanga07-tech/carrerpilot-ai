export interface StudentProfile {
  targetGoal: string;
  skills: string;
  improveTopics: string;
  availableHours: number;
}

export interface PlanTask {
  id: string;
  title: string;
  action: string;
  focusArea: string;
  durationMinutes: number;
  completed: boolean;
}

export interface WeeklyPlanState {
  profile: StudentProfile;
  weekFocus: string;
  tasks: PlanTask[];
  replanExplanation: string | null;
  lastUpdatedAt: string;
}

export type TaskFilter = "all" | "remaining" | "completed";

export const DEMO_PROFILE: StudentProfile = {
  targetGoal: "Third-year CSE software engineering internship prep",
  skills: "C++ and basic React",
  improveTopics: "DSA and Computer Networks",
  availableHours: 4,
};

export const EMPTY_PROFILE: StudentProfile = {
  targetGoal: "",
  skills: "",
  improveTopics: "",
  availableHours: 4,
};
