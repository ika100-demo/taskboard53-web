import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import HomePage from "@/app/page";

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

async function renderPage(fetchMock: ReturnType<typeof vi.fn>) {
  vi.stubGlobal("fetch", fetchMock);
  render(await HomePage());
  return fetchMock;
}

beforeEach(() => {
  process.env.TASK_API_URL = "http://api.test";
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("HomePage", () => {
  it("owns the main landmark the skip link targets", async () => {
    await renderPage(vi.fn().mockResolvedValue(json(200, [])));
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
  });

  it("AC-001.1 renders the Tasks heading and lists the tasks the API returns, in order", async () => {
    const fetchMock = await renderPage(
      vi.fn().mockResolvedValue(
        json(200, [
          { id: "1", title: "Buy milk", due_date: "2026-01-05" },
          { id: "2", title: "Call the plumber", due_date: null },
        ]),
      ),
    );
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: "Tasks" })).toBeInTheDocument();
    expect(String(fetchMock.mock.calls[0][0])).toBe("http://api.test/tasks");
    const items = within(screen.getByRole("list", { name: "All tasks" })).getAllByRole("listitem");
    expect(items.map((li) => li.textContent)).toEqual([
      expect.stringContaining("Buy milk"),
      expect.stringContaining("Call the plumber"),
    ]);
    expect(items[0]).toHaveTextContent("2026-01-05");
    expect(items[1]).toHaveTextContent("No due date");
  });

  it("AC-001.2 shows No tasks yet when the API returns []", async () => {
    await renderPage(vi.fn().mockResolvedValue(json(200, [])));
    expect(screen.getByText("No tasks yet")).toBeInTheDocument();
  });

  it("AC-001.3 offers the create form", async () => {
    await renderPage(vi.fn().mockResolvedValue(json(200, [])));
    expect(screen.getByLabelText("Title")).toBeInTheDocument();
    expect(screen.getByLabelText("Due date (optional)")).toHaveAttribute("type", "date");
    expect(screen.getByRole("button", { name: "Add task" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Add a task" })).toBeInTheDocument();
  });

  it.each([
    ["a refused connection", () => vi.fn().mockRejectedValue(new TypeError("fetch failed"))],
    ["a timeout", () => vi.fn().mockRejectedValue(new DOMException("timed out", "TimeoutError"))],
    ["a 503", () => vi.fn().mockResolvedValue(json(503, { detail: "database unavailable" }))],
    ["a 500", () => vi.fn().mockResolvedValue(json(500, {}))],
    ["a body that is not a list", () => vi.fn().mockResolvedValue(json(200, { tasks: [] }))],
    ["a body that is not JSON", () => vi.fn().mockResolvedValue(new Response("<html>", { status: 200 }))],
  ])("AC-001.6 still renders and shows the load error on %s", async (_name, make) => {
    await renderPage(make());
    expect(screen.getByText("Tasks could not be loaded. Please try again later.")).toBeInTheDocument();
    expect(screen.queryByText("No tasks yet")).not.toBeInTheDocument();
    expect(screen.queryByText("database unavailable")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add task" })).toBeInTheDocument();
  });
});
