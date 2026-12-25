import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTask } from "@/app/actions";

const task = { id: "t1", title: "Buy milk", due_date: "2026-01-05" };

function created(body: unknown = task): Response {
  return new Response(JSON.stringify(body), { status: 201, headers: { "content-type": "application/json" } });
}

beforeEach(() => {
  process.env.TASK_API_URL = "http://api.test";
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createTask server action", () => {
  it("AC-001.3 posts {title, due_date} and returns the created task", async () => {
    const fetchMock = vi.fn().mockResolvedValue(created());
    vi.stubGlobal("fetch", fetchMock);
    expect(await createTask({ title: "Buy milk", due_date: "2026-01-05" })).toEqual({ ok: true, task });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body as string)).toEqual({ title: "Buy milk", due_date: "2026-01-05" });
  });

  it("AC-001.3 normalises an empty or missing due_date to null", async () => {
    for (const due of ["", undefined, null]) {
      const fetchMock = vi.fn().mockResolvedValue(created({ ...task, due_date: null }));
      vi.stubGlobal("fetch", fetchMock);
      await createTask({ title: "Buy milk", due_date: due as unknown as string | null });
      expect(JSON.parse(fetchMock.mock.calls[0][1].body as string)).toEqual({ title: "Buy milk", due_date: null });
    }
  });

  it("AC-001.4 re-validates the title without calling the API", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    for (const title of ["", "   ", "x".repeat(201)]) {
      expect(await createTask({ title, due_date: null })).toEqual({ ok: false, error: "title" });
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("AC-001.7 refuses a forged due_date without calling the API", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(await createTask({ title: "x", due_date: "tomorrow" })).toEqual({ ok: false, error: "save" });
    expect(await createTask({ title: "x", due_date: "2026-1-5" })).toEqual({ ok: false, error: "save" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("AC-001.5 passes a 422 naming title through as the title error", async () => {
    const body = { detail: [{ loc: ["body", "title"], type: "string_too_long", msg: "m" }] };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status: 422 })));
    expect(await createTask({ title: "x", due_date: null })).toEqual({ ok: false, error: "title" });
  });

  it("AC-001.7 returns the save error when the API fails, and never throws", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
    expect(await createTask({ title: "x", due_date: null })).toEqual({ ok: false, error: "save" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 503 })));
    expect(await createTask({ title: "x", due_date: null })).toEqual({ ok: false, error: "save" });
  });
});
