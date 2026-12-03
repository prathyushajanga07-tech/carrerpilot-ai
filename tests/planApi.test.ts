import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { createPlanApiApp, type GenerateJsonFn, type PlanTask } from "../server/planApp";

function startTestServer(generateJson: GenerateJsonFn): Promise<{
  baseUrl: string;
  close: () => Promise<void>;
}> {
  const app = createPlanApiApp({ generateJson });
  const server = http.createServer(app);
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address() as AddressInfo;
      resolve({
        baseUrl: `http://127.0.0.1:${address.port}`,
        close: () =>
          new Promise<void>((res, rej) =>
            server.close((err) => (err ? rej(err) : res()))
          ),
      });
    });
  });
}

describe("CareerOS plan API logic", () => {
  let closeServer: (() => Promise<void>) | null = null;

  afterEach(async () => {
    if (closeServer) {
      await closeServer();
      closeServer = null;
    }
  });

  it("caps and normalizes a 4-hour weekly plan to 240 minutes or less without an API key", async () => {
    const mockGenerateJson: GenerateJsonFn = async () =>
      JSON.stringify({
        weekFocus: "Strengthen C++ DSA patterns and core Computer Networks protocols.",
        tasks: [
          {
            title: "Solve 3 sliding window problems in C++",
            action: "Implement optimal solutions on LeetCode and record time/space notes.",
            focusArea: "DSA",
            durationMinutes: 90,
          },
          {
            title: "Trace TCP 3-way handshake and congestion control",
            action: "Draw state transitions for SYN, SYN-ACK, ACK, and slow start.",
            focusArea: "Computer Networks",
            durationMinutes: 65,
          },
          {
            title: "Practice binary search on answer in C++",
            action: "Solve 2 medium allocation problems using lower_bound templates.",
            focusArea: "DSA",
            durationMinutes: 75,
          },
          {
            title: "Compare DNS lookup and HTTP/2 multiplexing",
            action: "Write a 1-page cheat sheet covering recursive DNS and TLS handshake.",
            focusArea: "Computer Networks",
            durationMinutes: 55,
          },
        ],
      });

    const srv = await startTestServer(mockGenerateJson);
    closeServer = srv.close;

    const response = await fetch(`${srv.baseUrl}/api/plan/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetGoal: "Third-year CSE software engineering internship prep",
        skills: "C++ and basic React",
        improveTopics: "DSA and Computer Networks",
        availableHours: 4,
      }),
    });

    expect(response.status).toBe(200);
    const data = (await response.json()) as {
      tasks: PlanTask[];
      totalMinutes: number;
      weekFocus: string;
    };

    const summedMinutes = data.tasks.reduce((sum, task) => sum + task.durationMinutes, 0);
    expect(data.tasks.length).toBeGreaterThan(0);
    expect(summedMinutes).toBeLessThanOrEqual(240);
    expect(data.totalMinutes).toBe(summedMinutes);
    expect(data.totalMinutes).toBeLessThanOrEqual(240);
  });

  it("revises unfinished tasks to 90 minutes or less when replanning with 90 minutes left", async () => {
    const mockGenerateJson: GenerateJsonFn = async () =>
      JSON.stringify({
        changeSummary:
          "Condensed the remaining networking drills and focused DSA practice on two timed C++ problems to fit within 90 minutes.",
        revisedTasks: [
          {
            title: "Timed C++ two-pointer & binary search sprint",
            action: "Solve 2 medium LeetCode problems in 45 minutes with complexity notes.",
            focusArea: "DSA",
            durationMinutes: 60,
          },
          {
            title: "Review TCP vs UDP and HTTP status codes",
            action: "Summarize packet loss handling and 4xx/5xx codes for interviews.",
            focusArea: "Computer Networks",
            durationMinutes: 50,
          },
        ],
      });

    const srv = await startTestServer(mockGenerateJson);
    closeServer = srv.close;

    const completedTasks: PlanTask[] = [
      {
        id: "task-1",
        title: "Solve 3 sliding window problems in C++",
        action: "Implement optimal solutions on LeetCode.",
        focusArea: "DSA",
        durationMinutes: 75,
        completed: true,
      },
    ];

    const unfinishedTasks: PlanTask[] = [
      {
        id: "task-2",
        title: "Trace TCP 3-way handshake and congestion control",
        action: "Draw state transitions and packet headers.",
        focusArea: "Computer Networks",
        durationMinutes: 75,
        completed: false,
      },
      {
        id: "task-3",
        title: "Practice binary search on answer in C++",
        action: "Solve 3 medium problems.",
        focusArea: "DSA",
        durationMinutes: 90,
        completed: false,
      },
    ];

    const response = await fetch(`${srv.baseUrl}/api/plan/replan`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profile: {
          targetGoal: "Third-year CSE software engineering internship prep",
          skills: "C++ and basic React",
          improveTopics: "DSA and Computer Networks",
          availableHours: 4,
        },
        completedTasks,
        unfinishedTasks,
        remainingHours: 1.5,
      }),
    });

    expect(response.status).toBe(200);
    const data = (await response.json()) as {
      changeSummary: string;
      revisedTasks: PlanTask[];
      remainingMinutes: number;
    };

    const unfinishedTotal = data.revisedTasks.reduce(
      (sum, task) => sum + task.durationMinutes,
      0
    );

    expect(data.revisedTasks.length).toBeGreaterThan(0);
    expect(data.revisedTasks.every((t) => t.completed === false)).toBe(true);
    expect(unfinishedTotal).toBeLessThanOrEqual(90);
    expect(data.remainingMinutes).toBe(unfinishedTotal);
    expect(data.changeSummary.length).toBeGreaterThan(10);
  });

  it("maps upstream 503 UNAVAILABLE to JSON 429 so preview proxy never swaps it for HTML warmup page", async () => {
    const mockGenerateJson: GenerateJsonFn = async () => {
      const err = new Error(
        JSON.stringify({
          error: {
            code: 503,
            message: "This model is currently experiencing high demand.",
            status: "UNAVAILABLE",
          },
        })
      ) as Error & { status?: number };
      err.status = 503;
      throw err;
    };

    const srv = await startTestServer(mockGenerateJson);
    closeServer = srv.close;

    const response = await fetch(`${srv.baseUrl}/api/plan/replan`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profile: {
          skills: "C++ and basic React",
          improveTopics: "DSA and Computer Networks",
          availableHours: 4,
        },
        completedTasks: [],
        unfinishedTasks: [
          {
            id: "t-1",
            title: "Task 1",
            action: "Action 1",
            focusArea: "DSA",
            durationMinutes: 60,
            completed: false,
          },
        ],
        remainingHours: 1.5,
      }),
    });

    expect([403, 502, 503, 504]).not.toContain(response.status);
    expect(response.status).toBe(429);
    expect(response.headers.get("content-type")).toContain("application/json");
    const body = (await response.json()) as { error: string };
    expect(body.error).toMatch(/temporarily busy/i);

    const missingApi = await fetch(`${srv.baseUrl}/api/plan/unknown`, {
      method: "POST",
    });
    expect(missingApi.status).toBe(404);
    expect(missingApi.headers.get("content-type")).toContain("application/json");
  });
});
