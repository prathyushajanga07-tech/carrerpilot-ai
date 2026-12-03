import express, { type Express } from "express";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const PRIMARY_MODEL = "gemini-4-hydrogen";
const FALLBACK_MODEL = "gemini-3.1-flash-lite";

export interface RawGeneratedTask {
  title: string;
  action: string;
  focusArea: string;
  durationMinutes: number;
}

export interface PlanTask extends RawGeneratedTask {
  id: string;
  completed: boolean;
}

export type GenerateJsonFn = (params: {
  model: string;
  prompt: string;
  systemInstruction: string;
  responseSchema: Record<string, unknown>;
}) => Promise<string>;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error("GEMINI_API_KEY is not configured. Check Settings > Secrets.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

async function defaultGenerateJson(params: {
  model: string;
  prompt: string;
  systemInstruction: string;
  responseSchema: Record<string, unknown>;
}): Promise<string> {
  const ai = getGeminiClient();
  const response = await ai.models.generateContent({
    model: params.model,
    contents: params.prompt,
    config: {
      systemInstruction: params.systemInstruction,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: "application/json",
      responseSchema: params.responseSchema,
    },
  });
  return (response.text ?? "{}").trim();
}

export function normalizeTaskDurations(
  tasks: RawGeneratedTask[],
  targetMinutes: number
): RawGeneratedTask[] {
  if (tasks.length === 0 || targetMinutes <= 0) return [];

  const minPerTask = targetMinutes < 10 ? targetMinutes : 10;
  const maxTasks = Math.max(1, Math.floor(targetMinutes / minPerTask));

  const sanitized = tasks.slice(0, maxTasks).map((task) => ({
    title: String(task.title || "").trim(),
    action: String(task.action || "").trim(),
    focusArea: String(task.focusArea || "Internship Prep").trim(),
    durationMinutes: Math.max(minPerTask, Math.round(Number(task.durationMinutes) || 30)),
  }));

  const currentSum = sanitized.reduce((sum, t) => sum + t.durationMinutes, 0);
  if (currentSum === targetMinutes) return sanitized;

  const scale = targetMinutes / currentSum;
  const scaled = sanitized.map((task) => ({
    ...task,
    durationMinutes: Math.max(
      minPerTask,
      Math.round((task.durationMinutes * scale) / 5) * 5
    ),
  }));

  let diff = targetMinutes - scaled.reduce((sum, t) => sum + t.durationMinutes, 0);

  if (diff > 0 && scaled.length > 0) {
    scaled[scaled.length - 1].durationMinutes += diff;
  } else if (diff < 0) {
    let remainingToCut = -diff;
    for (let i = scaled.length - 1; i >= 0 && remainingToCut > 0; i--) {
      const reducible = scaled[i].durationMinutes - minPerTask;
      if (reducible > 0) {
        const cut = Math.min(reducible, remainingToCut);
        scaled[i].durationMinutes -= cut;
        remainingToCut -= cut;
      }
    }
  }

  return scaled;
}

function extractStatusCode(err: unknown): number | undefined {
  const errObj = err as { status?: number; message?: string };
  if (typeof errObj?.status === "number") return errObj.status;
  const raw = (errObj?.message ?? "").trim();
  if (raw.startsWith("{")) {
    try {
      const parsed = JSON.parse(raw) as { error?: { code?: number } };
      if (typeof parsed?.error?.code === "number") return parsed.error.code;
    } catch {
      // ignore
    }
  }
  return undefined;
}

async function callModelWithRetry<T>(
  fn: (modelName: string) => Promise<T>,
  maxAttempts = 2
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn(PRIMARY_MODEL);
    } catch (err) {
      lastError = err;
      const status = extractStatusCode(err);
      if (status && status >= 400 && status < 500 && status !== 429) {
        throw err;
      }
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 500 * attempt));
      }
    }
  }
  const finalStatus = extractStatusCode(lastError);
  if (finalStatus === 503 || finalStatus === 429 || finalStatus === 502 || finalStatus === 504) {
    return await fn(FALLBACK_MODEL);
  }
  throw lastError;
}

function extractReadableMessage(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as {
        error?: { message?: string; status?: string };
        message?: string;
      };
      if (parsed?.error?.message) return parsed.error.message;
      if (parsed?.message) return parsed.message;
    } catch {
      // fall through
    }
  }
  return raw;
}

function formatApiError(err: unknown): { status: number; message: string } {
  const errObj = err as { status?: number; message?: string };
  const rawMsg = errObj?.message || "Failed to generate study plan.";
  const msg = extractReadableMessage(rawMsg);
  const status = extractStatusCode(err) ?? 500;
  if (status === 403 || msg.includes("PERMISSION_DENIED") || msg.includes("API_KEY_INVALID")) {
    return {
      status: 400,
      message: "Gemini API key is missing or invalid. Please check your key in Settings > Secrets.",
    };
  }
  if (status === 429 || msg.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message: "Rate limit reached for the AI planner. Please wait a moment and try again.",
    };
  }
  if (status === 503 || msg.includes("UNAVAILABLE") || msg.includes("high demand")) {
    // Map upstream 503 to 429 so the preview reverse proxy passes JSON through instead of intercepting 503 with warmup HTML.
    return {
      status: 429,
      message: "The AI planner is temporarily busy due to high demand. Please try again in a few seconds.",
    };
  }
  // Never emit 403, 502, 503, or 504, which nginx proxy_intercept_errors replaces with HTML error pages.
  const safeStatus =
    status >= 400 && status < 600 && ![403, 502, 503, 504].includes(status)
      ? status
      : 500;
  return { status: safeStatus, message: msg };
}

export function createPlanApiApp(options?: { generateJson?: GenerateJsonFn }): Express {
  const generateJson = options?.generateJson ?? defaultGenerateJson;
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post("/api/plan/generate", async (req, res) => {
    try {
      const { skills, improveTopics, targetGoal, availableHours } = req.body ?? {};

      const cleanSkills = typeof skills === "string" ? skills.trim() : "";
      const cleanTopics = typeof improveTopics === "string" ? improveTopics.trim() : "";
      const cleanGoal =
        typeof targetGoal === "string" && targetGoal.trim()
          ? targetGoal.trim()
          : "Prepare for third-year CSE software engineering internships";
      const parsedHours = Number(availableHours);

      if (!cleanSkills || !cleanTopics) {
        res.status(400).json({
          error: "Please fill in both your current skills and what you want to improve.",
        });
        return;
      }
      if (!Number.isFinite(parsedHours) || parsedHours < 0.5 || parsedHours > 40) {
        res.status(400).json({
          error: "Weekly available hours must be between 0.5 and 40 hours.",
        });
        return;
      }

      const targetMinutes = Math.round(parsedHours * 60);

      const prompt = `Create a practical weekly study checklist for a third-year Computer Science & Engineering (CSE) student preparing for software engineering internships.

Student Profile:
- Target goal: ${cleanGoal}
- Current skills: ${cleanSkills}
- Topics to improve this week: ${cleanTopics}
- Total study time available this week: ${parsedHours} hours (${targetMinutes} minutes)

Rules:
1. Return 4 to 7 concrete, realistic tasks tailored directly to their current skills and target improvement topics.
2. Every task MUST specify a concrete action (exact problem types, mini-build, diagram, trace, or drill—no vague "study DSA" or "review networking") and a durationMinutes integer.
3. The sum of durationMinutes across all tasks MUST equal exactly ${targetMinutes} minutes.
4. Keep task titles concise (4-10 words) and actions specific and encouraging (1-2 sentences, max ~30 words).
5. Use clean focusArea labels matching their topics (e.g., "DSA", "Computer Networks", "React", "System Basics").`;

      const rawText = await callModelWithRetry((modelName) =>
        generateJson({
          model: modelName,
          prompt,
          systemInstruction:
            "You are a pragmatic senior software engineering mentor helping 3rd-year CSE students turn limited weekly hours into concrete internship-ready deliverables.",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              weekFocus: {
                type: Type.STRING,
                description: "One concise sentence summarizing the focus of this week's plan.",
              },
              tasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    action: { type: Type.STRING },
                    focusArea: { type: Type.STRING },
                    durationMinutes: { type: Type.INTEGER },
                  },
                  required: ["title", "action", "focusArea", "durationMinutes"],
                },
              },
            },
            required: ["weekFocus", "tasks"],
          },
        })
      );

      const rawJson = JSON.parse(rawText || "{}") as {
        weekFocus?: string;
        tasks?: RawGeneratedTask[];
      };

      const normalized = normalizeTaskDurations(rawJson.tasks ?? [], targetMinutes);
      if (normalized.length === 0) {
        res.status(500).json({ error: "Could not generate tasks. Please try again." });
        return;
      }

      const tasks: PlanTask[] = normalized.map((t, index) => ({
        ...t,
        id: `task-${Date.now()}-${index}`,
        completed: false,
      }));

      res.json({
        weekFocus:
          rawJson.weekFocus?.trim() ||
          `Focused ${parsedHours}h sprint targeting ${cleanTopics}.`,
        tasks,
        totalMinutes: tasks.reduce((sum, t) => sum + t.durationMinutes, 0),
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/plan/replan", async (req, res) => {
    try {
      const { profile, completedTasks, unfinishedTasks, remainingHours } = req.body ?? {};
      const parsedRemaining = Number(remainingHours);

      if (!Number.isFinite(parsedRemaining) || parsedRemaining < 0.25 || parsedRemaining > 40) {
        res.status(400).json({
          error: "Remaining time left must be between 0.25 and 40 hours.",
        });
        return;
      }

      const unfinishedList: PlanTask[] = Array.isArray(unfinishedTasks) ? unfinishedTasks : [];
      const completedList: PlanTask[] = Array.isArray(completedTasks) ? completedTasks : [];

      if (unfinishedList.length === 0) {
        res.status(400).json({
          error: "All tasks are already completed—nothing left to replan.",
        });
        return;
      }

      const remainingMinutes = Math.round(parsedRemaining * 60);

      const prompt = `A third-year CSE student needs to replan the rest of their week because their remaining time budget changed.

Student Profile:
- Target goal: ${profile?.targetGoal || "Software engineering internship"}
- Current skills: ${profile?.skills || "C++ and React"}
- Topics to improve: ${profile?.improveTopics || "DSA and Computer Networks"}

Already completed tasks (KEEP THESE COMPLETED, do not repeat or modify them):
${
  completedList.length > 0
    ? completedList
        .map((t) => `- [DONE] ${t.title} (${t.focusArea}, ${t.durationMinutes} min)`)
        .join("\n")
    : "- None yet"
}

Previously unfinished tasks:
${unfinishedList
  .map((t) => `- ${t.title} (${t.focusArea}, ${t.durationMinutes} min): ${t.action}`)
  .join("\n")}

New remaining time budget for unfinished work: ${parsedRemaining} hours (${remainingMinutes} minutes).

Rules:
1. Revise ONLY the unfinished tasks so their combined durationMinutes equals exactly ${remainingMinutes} minutes.
2. Depending on the remaining budget, condense, merge, trim low-priority scope, or expand depth while preserving internship impact across their improvement topics.
3. Give each revised task a concrete action and realistic durationMinutes (10 to 90 min).
4. Write "changeSummary" as STRICTLY ONE clear sentence explaining what changed to fit the new ${parsedRemaining}-hour budget.`;

      const rawText = await callModelWithRetry((modelName) =>
        generateJson({
          model: modelName,
          prompt,
          systemInstruction:
            "You are a pragmatic CSE internship mentor. Revise remaining weekly tasks cleanly to fit the exact time left, and summarize what changed in exactly one plain sentence.",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              changeSummary: {
                type: Type.STRING,
                description:
                  "Strictly one clear sentence explaining what changed in the unfinished tasks to fit the new time budget.",
              },
              revisedTasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    action: { type: Type.STRING },
                    focusArea: { type: Type.STRING },
                    durationMinutes: { type: Type.INTEGER },
                  },
                  required: ["title", "action", "focusArea", "durationMinutes"],
                },
              },
            },
            required: ["changeSummary", "revisedTasks"],
          },
        })
      );

      const rawJson = JSON.parse(rawText || "{}") as {
        changeSummary?: string;
        revisedTasks?: RawGeneratedTask[];
      };

      const normalized = normalizeTaskDurations(rawJson.revisedTasks ?? [], remainingMinutes);
      if (normalized.length === 0) {
        res.status(500).json({ error: "Could not replan tasks. Please try again." });
        return;
      }

      const revisedTasks: PlanTask[] = normalized.map((t, index) => ({
        ...t,
        id: `replan-${Date.now()}-${index}`,
        completed: false,
      }));

      let summary = (rawJson.changeSummary ?? "").trim();
      if (!summary) {
        summary = `Adjusted your ${revisedTasks.length} remaining tasks to fit within your ${parsedRemaining}-hour budget.`;
      }

      res.json({
        changeSummary: summary,
        revisedTasks,
        remainingMinutes,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API route not found." });
  });

  app.use(
    (
      err: unknown,
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (req.path.startsWith("/api")) {
        const formatted = formatApiError(err);
        res.status(formatted.status).json({ error: formatted.message });
        return;
      }
      next(err);
    }
  );

  return app;
}
