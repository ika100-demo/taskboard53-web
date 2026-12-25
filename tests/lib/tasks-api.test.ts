import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { listTasks, mapCreateResponse, postTask, taskApiUrl } from "@/lib/tasks/api";

const task = { id: "1", title: "a", due_date: null };

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}

beforeEach(() => {
  vi.stubEnv("TASK_API_URL", "http://api.test/");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("taskApiUrl", () => {
  it("defaults and strips the trailing slash", () => {
    expect(taskApiUrl()).toBe("http://api.test");
    vi.stubEnv("TASK_API_URL", "");
    expect(taskApiUrl()).toBe("http://localhost:8080");
  });
});

describe("listTasks", () => {
  it("handles the answers", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(200, [task])));
    expect(await listTasks()).toEqual({ ok: true, tasks: [task] });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(200, [])));
    expect(await listTasks()).toEqual({ ok: true, tasks: [] });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(503, [])));
    expect(await listTasks()).toEqual({ ok: false });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(200, { a: 1 })));
    expect(await listTasks()).toEqual({ ok: false });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(200, [{ id: "1" }])));
    expect(await listTasks()).toEqual({ ok: false });
  });

  it("never throws on abort or refusal", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new DOMException("t", "TimeoutError")));
    expect(await listTasks()).toEqual({ ok: false });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("refused")));
    expect(await listTasks()).toEqual({ ok: false });
  });
});

describe("postTask and mapCreateResponse", () => {
  it("maps 201, 201 with bad body, 503 and non-JSON", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(201, task)));
    expect(await postTask({ title: "a", due_date: null })).toEqual({ ok: true, task });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(201, { x: 1 })));
    expect(await postTask({ title: "a", due_date: null })).toEqual({ ok: false, error: "save" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(503, {})));
    expect(await postTask({ title: "a", due_date: null })).toEqual({ ok: false, error: "save" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html>", { status: 422 })));
    expect(await postTask({ title: "a", due_date: null })).toEqual({ ok: false, error: "save" });
  });

  it("maps 422 by field", () => {
    expect(mapCreateResponse(422, { detail: [{ loc: ["body", "title"] }] })).toEqual({ ok: false, error: "title" });
    expect(mapCreateResponse(422, { detail: [{ loc: "body.title" }] })).toEqual({ ok: false, error: "title" });
    expect(mapCreateResponse(422, { detail: [{ loc: ["body", "due_date"] }] })).toEqual({ ok: false, error: "save" });
  });
});
