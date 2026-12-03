// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import type { PlanTask } from "../src/types/career";
import { loadSavedPlan } from "../src/utils/storage";

const INITIAL_MOCK_TASKS: PlanTask[] = [
  {
    id: "task-dsa-1",
    title: "Solve 3 C++ sliding window problems",
    action: "Implement O(n) solutions on LeetCode and document edge cases.",
    focusArea: "DSA",
    durationMinutes: 60,
    completed: false,
  },
  {
    id: "task-cn-1",
    title: "Trace TCP handshake and flow control",
    action: "Diagram SYN/ACK sequence numbers and sliding window sizing.",
    focusArea: "Computer Networks",
    durationMinutes: 60,
    completed: false,
  },
  {
    id: "task-dsa-2",
    title: "Implement BFS and DFS graph traversals in C++",
    action: "Code adjacency list traversals and solve 2 shortest-path drills.",
    focusArea: "DSA",
    durationMinutes: 60,
    completed: false,
  },
  {
    id: "task-cn-2",
    title: "Review DNS resolution and HTTP caching headers",
    action: "Trace an end-to-end browser request from DNS lookup to TLS.",
    focusArea: "Computer Networks",
    durationMinutes: 60,
    completed: false,
  },
];

const REVISED_MOCK_TASKS: PlanTask[] = [
  {
    id: "replan-cn-1",
    title: "Quick TCP handshake & DNS interview recap",
    action: "Review concise notes on TCP states and DNS lookup steps.",
    focusArea: "Computer Networks",
    durationMinutes: 40,
    completed: false,
  },
  {
    id: "replan-dsa-1",
    title: "Timed C++ BFS shortest-path drill",
    action: "Solve 1 medium grid BFS problem in 50 minutes with complexity notes.",
    focusArea: "DSA",
    durationMinutes: 50,
    completed: false,
  },
];

describe("CareerOS end-to-end UI, replanning, and browser storage", () => {
  beforeEach(() => {
    window.localStorage.clear();
    Element.prototype.scrollIntoView = vi.fn();

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === "string" ? input : input.toString();

        if (url === "/api/plan/generate") {
          const body = JSON.parse(String(init?.body ?? "{}")) as {
            availableHours?: number;
          };
          expect(body.availableHours).toBe(4);
          return new Response(
            JSON.stringify({
              weekFocus: "Focus 4 hours on C++ DSA fundamentals and Computer Networks.",
              tasks: INITIAL_MOCK_TASKS,
              totalMinutes: 240,
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          );
        }

        if (url === "/api/plan/replan") {
          const body = JSON.parse(String(init?.body ?? "{}")) as {
            completedTasks: PlanTask[];
            unfinishedTasks: PlanTask[];
            remainingHours: number;
          };
          expect(body.remainingHours).toBe(1.5);
          expect(body.completedTasks).toHaveLength(1);
          expect(body.completedTasks[0].title).toBe(INITIAL_MOCK_TASKS[0].title);
          expect(body.completedTasks[0].completed).toBe(true);

          return new Response(
            JSON.stringify({
              changeSummary:
                "Merged the remaining DSA and Computer Networks drills into two focused sessions totaling 90 minutes.",
              revisedTasks: REVISED_MOCK_TASKS,
              remainingMinutes: 90,
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          );
        }

        return new Response(JSON.stringify({ error: "Not found" }), { status: 404 });
      })
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("fills demo profile, caps 4h plan <= 240 min, preserves completed task on 90m replan, and restores from localStorage", async () => {
    const firstRender = render(<App />);

    // 1. Click "Try demo profile" and verify demo fields
    const demoButtons = screen.getAllByRole("button", { name: /try demo profile/i });
    fireEvent.click(demoButtons[0]);

    expect((screen.getByLabelText(/current skills/i) as HTMLInputElement).value).toBe(
      "C++ and basic React"
    );
    expect((screen.getByLabelText(/topics to improve/i) as HTMLInputElement).value).toBe(
      "DSA and Computer Networks"
    );
    expect((screen.getByLabelText(/time available this week/i) as HTMLInputElement).value).toBe(
      "4"
    );

    // 2. Generate weekly checklist and verify 4h plan totals <= 240 minutes
    fireEvent.click(screen.getByRole("button", { name: /generate weekly checklist/i }));

    await waitFor(() => {
      expect(screen.getByText(INITIAL_MOCK_TASKS[0].title)).toBeTruthy();
    });

    const generatedPlan = loadSavedPlan();
    expect(generatedPlan).not.toBeNull();
    const initialTotalMinutes = generatedPlan!.tasks.reduce(
      (sum, t) => sum + t.durationMinutes,
      0
    );
    expect(initialTotalMinutes).toBeLessThanOrEqual(240);

    // 3. Complete the first task
    const firstTaskCheckbox = screen.getByRole("checkbox", {
      name: /Solve 3 C\+\+ sliding window problems/i,
    });
    fireEvent.click(firstTaskCheckbox);
    expect(firstTaskCheckbox.getAttribute("aria-checked")).toBe("true");

    // 4. Open "Replan my week" and replan with 90 minutes (1.5 hours) left
    const replanTriggers = screen.getAllByRole("button", { name: /replan my week/i });
    fireEvent.click(replanTriggers[0]);

    const remainingInput = screen.getByLabelText(/time left this week/i) as HTMLInputElement;
    fireEvent.change(remainingInput, { target: { value: "1.5" } });

    fireEvent.click(screen.getByRole("button", { name: /update remaining tasks/i }));

    await waitFor(() => {
      expect(screen.getByText(REVISED_MOCK_TASKS[0].title)).toBeTruthy();
    });

    // Completed task is preserved and still checked
    const preservedTask = screen.getByRole("checkbox", {
      name: /Solve 3 C\+\+ sliding window problems/i,
    });
    expect(preservedTask.getAttribute("aria-checked")).toBe("true");

    // Unfinished tasks after replanning total <= 90 minutes
    const replannedState = loadSavedPlan();
    expect(replannedState).not.toBeNull();
    const unfinishedAfterReplan = replannedState!.tasks.filter((t) => !t.completed);
    const unfinishedMinutes = unfinishedAfterReplan.reduce(
      (sum, t) => sum + t.durationMinutes,
      0
    );
    expect(unfinishedAfterReplan.length).toBeGreaterThan(0);
    expect(unfinishedMinutes).toBeLessThanOrEqual(90);

    // 5. Unmount and remount App to verify browser storage restores profile, plan, and completed task
    firstRender.unmount();
    render(<App />);

    expect((screen.getByLabelText(/current skills/i) as HTMLInputElement).value).toBe(
      "C++ and basic React"
    );
    expect((screen.getByLabelText(/topics to improve/i) as HTMLInputElement).value).toBe(
      "DSA and Computer Networks"
    );
    expect((screen.getByLabelText(/time available this week/i) as HTMLInputElement).value).toBe(
      "4"
    );

    const restoredCompletedCheckbox = screen.getByRole("checkbox", {
      name: /Solve 3 C\+\+ sliding window problems/i,
    });
    expect(restoredCompletedCheckbox.getAttribute("aria-checked")).toBe("true");
    expect(screen.getByText(REVISED_MOCK_TASKS[0].title)).toBeTruthy();
    expect(screen.getByText(REVISED_MOCK_TASKS[1].title)).toBeTruthy();
    expect(
      screen.getByText(
        /Merged the remaining DSA and Computer Networks drills into two focused sessions totaling 90 minutes\./i
      )
    ).toBeTruthy();
  });

  it("handles HTML non-JSON replan response with a readable retryable error and preserves plan and checkmarks", async () => {
    let replanAttempts = 0;

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = typeof input === "string" ? input : input.toString();

        if (url === "/api/plan/generate") {
          return new Response(
            JSON.stringify({
              weekFocus: "Focus 4 hours on C++ DSA fundamentals and Computer Networks.",
              tasks: INITIAL_MOCK_TASKS,
              totalMinutes: 240,
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          );
        }

        if (url === "/api/plan/replan") {
          replanAttempts += 1;
          if (replanAttempts === 1) {
            return new Response(
              "<!doctype html><html lang=\"en\"><head><title>Warming up</title></head><body>Please wait</body></html>",
              { status: 503, headers: { "Content-Type": "text/html" } }
            );
          }

          return new Response(
            JSON.stringify({
              changeSummary:
                "Condensed remaining tasks into two focused sessions totaling 90 minutes.",
              revisedTasks: REVISED_MOCK_TASKS,
              remainingMinutes: 90,
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          );
        }

        return new Response(JSON.stringify({ error: "Not found" }), { status: 404 });
      })
    );

    render(<App />);

    // Load demo profile & generate
    const demoButtons = screen.getAllByRole("button", { name: /try demo profile/i });
    fireEvent.click(demoButtons[0]);
    fireEvent.click(screen.getByRole("button", { name: /generate weekly checklist/i }));

    await waitFor(() => {
      expect(screen.getByText(INITIAL_MOCK_TASKS[0].title)).toBeTruthy();
    });

    // Complete first task
    const firstCheckbox = screen.getByRole("checkbox", {
      name: /Solve 3 C\+\+ sliding window problems/i,
    });
    fireEvent.click(firstCheckbox);
    expect(firstCheckbox.getAttribute("aria-checked")).toBe("true");

    // Attempt replan with 1.5 hours -> hits HTML 503 response
    const replanTriggers = screen.getAllByRole("button", { name: /replan my week/i });
    fireEvent.click(replanTriggers[0]);

    const remainingInput = screen.getByLabelText(/time left this week/i) as HTMLInputElement;
    fireEvent.change(remainingInput, { target: { value: "1.5" } });
    fireEvent.click(screen.getByRole("button", { name: /update remaining tasks/i }));

    await waitFor(() => {
      const alert = screen.getByRole("alert");
      expect(alert.textContent).toMatch(/current plan and checkmarks are preserved/i);
      expect(alert.textContent).not.toMatch(/Unexpected token/i);
    });

    // Existing plan & completed checkmark remain intact in both DOM and localStorage
    expect(screen.getByText(INITIAL_MOCK_TASKS[1].title)).toBeTruthy();
    expect(
      screen
        .getByRole("checkbox", { name: /Solve 3 C\+\+ sliding window problems/i })
        .getAttribute("aria-checked")
    ).toBe("true");
    const savedDuringFailure = loadSavedPlan();
    expect(savedDuringFailure?.tasks).toHaveLength(INITIAL_MOCK_TASKS.length);
    expect(savedDuringFailure?.tasks[0].completed).toBe(true);

    // Retry from the same modal and succeed
    fireEvent.click(screen.getByRole("button", { name: /retry update remaining tasks/i }));

    await waitFor(() => {
      expect(screen.getByText(REVISED_MOCK_TASKS[0].title)).toBeTruthy();
    });
    expect(
      screen
        .getByRole("checkbox", { name: /Solve 3 C\+\+ sliding window problems/i })
        .getAttribute("aria-checked")
    ).toBe("true");
  });
});
