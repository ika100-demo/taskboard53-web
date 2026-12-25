import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  DEFAULT_TASK_API_URL,
  TASK_API_TIMEOUT_MS,
  listTasks,
  mapCreateResponse,
  postTask,
  taskApiUrl,
} from "@/lib/tasks/api";

const task = { id: "t1", title: "Buy milk", due_date: "2026-01-05" };

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

const originalUrl = process.env.TASK_API_URL;

beforeEach(() => {
  process.env.TASK_API_URL = "http://api.test";
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  if (originalUrl === undefined) delete process.env.TASK_API_URL;
  else process.env.TASK_API_URL = originalUrl;
});

describe("taskApiUrl", () => {
  it("AC-001.1 reads TASK_API_URL on every call and strips a trailing slash", () => {
    process.env.TASK_API_URL = "http://a.test/";
    expect(taskApiUrl()).toBe("http://a.test");
    process.env.TASK_API_URL = "http://b.test";
    expect(taskApiUrl()).toBe("http://b.test");
  });

  it("AC-001.1 falls back to the local default", () => {
    delete process.env.TASK_API_URL;
    expect(DEFAULT_TASK_API_URL).toBe("http://localhost:8080");
    expect(taskApiUrl()).toBe("http://localhost:8080");
  });
});

describe("listTasks", () => {
  it("AC-001.1 returns the tasks in API order from GET {base}/tasks with no-store and a 5 s timeout", async () => {
    const second = { id: "t2", title: "Call", due_date: null };
    const fetchMock = vi.fn().mockResolvedValue(json(200, [task, second]));
    vi.stubGlobal("fetch", fetchMock);
    const timeout = vi.spyOn(AbortSignal, "timeout");

    expect(TASK_API_TIMEOUT_MS).toBe(5000);
    expect(await listTasks()).toEqual({ ok: true, tasks: [task, second] });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("http://api.test/tasks");
    expect(init?.method ?? "GET").toBe("GET");
    expect(init?.cache).toBe("no-store");
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    expect(timeout).toHaveBeenCalledWith(5000);
  });

  it("AC-001.2 returns an empty list for 200 []", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(200, [])));
    expect(await listTasks()).toEqual({ ok: true, tasks: [] });
  });

  it("AC-001.6 maps non-200 answers to a failure", async () => {
    for (const status of [201, 404, 500, 503]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(status, [task])));
      expect(await listTasks()).toEqual({ ok: false });
    }
  });

  it("AC-001.6 maps invalid bodies to a failure", async () => {
    const bodies: unknown[] = [
      { detail: "database unavailable" },
      "text",
      [{ id: "", title: "a", due_date: null }],
      [{ id: "1", title: 5, due_date: null }],
      [{ id: "1", title: "a", due_date: 5 }],
      [{ id: "1", title: "a" }],
      [null],
    ];
    for (const body of bodies) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(200, body)));
      expect(await listTasks()).toEqual({ ok: false });
    }
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("not json", { status: 200 })));
    expect(await listTasks()).toEqual({ ok: false });
  });

  it("AC-001.6 never throws on a refused connection or a timeout", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
    expect(await listTasks()).toEqual({ ok: false });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new DOMException("timed out", "TimeoutError")));
    expect(await listTasks()).toEqual({ ok: false });
  });
});

describe("postTask", () => {
  it("AC-001.3 posts exactly {title, due_date} as JSON once, with a 5 s timeout", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(201, task));
    vi.stubGlobal("fetch", fetchMock);
    const timeout = vi.spyOn(AbortSignal, "timeout");

    const result = await postTask({ title: "  Buy milk ", due_date: "2026-01-05" });
    expect(result).toEqual({ ok: true, task });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("http://api.test/tasks");
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("content-type")).toContain("application/json");
    expect(JSON.parse(init.body as string)).toEqual({ title: "  Buy milk ", due_date: "2026-01-05" });
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(timeout).toHaveBeenCalledWith(5000);
  });

  it("AC-001.3 sends due_date null when there is none", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(201, { ...task, due_date: null }));
    vi.stubGlobal("fetch", fetchMock);
    await postTask({ title: "Buy milk", due_date: null });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body as string)).toEqual({ title: "Buy milk", due_date: null });
  });

  it("AC-001.5 maps a 422 naming title to the title error", async () => {
    const body = { detail: [{ loc: ["body", "title"], type: "string_too_long", msg: "too long" }] };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(422, body)));
    expect(await postTask({ title: "x", due_date: null })).toEqual({ ok: false, error: "title" });
  });

  it("AC-001.7 never retries and maps failures to the save error", async () => {
    const failures = [
      vi.fn().mockRejectedValue(new TypeError("fetch failed")),
      vi.fn().mockRejectedValue(new DOMException("timed out", "TimeoutError")),
      vi.fn().mockResolvedValue(json(503, { detail: "database unavailable" })),
      vi.fn().mockResolvedValue(new Response("<html>", { status: 502 })),
    ];
    for (const fetchMock of failures) {
      vi.stubGlobal("fetch", fetchMock);
      expect(await postTask({ title: "x", due_date: null })).toEqual({ ok: false, error: "save" });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    }
  });
});

describe("mapCreateResponse", () => {
  it("AC-001.3 maps 201 with a valid task to ok", () => {
    expect(mapCreateResponse(201, task)).toEqual({ ok: true, task });
    expect(mapCreateResponse(201, { ...task, due_date: null })).toEqual({ ok: true, task: { ...task, due_date: null } });
  });

  it("AC-001.7 maps a 201 whose body is not a Task to the save error", () => {
    expect(mapCreateResponse(201, { id: "", title: "a", due_date: null })).toEqual({ ok: false, error: "save" });
    expect(mapCreateResponse(201, "oops")).toEqual({ ok: false, error: "save" });
    expect(mapCreateResponse(201, null)).toEqual({ ok: false, error: "save" });
  });

  it("AC-001.5 maps a 422 naming title (array or dotted loc) to the title error", () => {
    expect(mapCreateResponse(422, { detail: [{ loc: ["body", "title"], type: "missing", msg: "m" }] })).toEqual({
      ok: false,
      error: "title",
    });
    expect(mapCreateResponse(422, { detail: [{ loc: "title", type: "string_too_short", msg: "m" }] })).toEqual({
      ok: false,
      error: "title",
    });
    expect(mapCreateResponse(422, { detail: [{ loc: "body.title", type: "value_error", msg: "m" }] })).toEqual({
      ok: false,
      error: "title",
    });
  });

  it("AC-001.7 maps a 422 not naming title, other statuses and odd bodies to the save error", () => {
    const save = { ok: false, error: "save" };
    expect(mapCreateResponse(422, { detail: [{ loc: ["body", "due_date"], type: "x", msg: "m" }] })).toEqual(save);
    expect(mapCreateResponse(422, { detail: "nope" })).toEqual(save);
    expect(mapCreateResponse(422, "text")).toEqual(save);
    expect(mapCreateResponse(422, null)).toEqual(save);
    expect(mapCreateResponse(503, { detail: "database unavailable" })).toEqual(save);
    expect(mapCreateResponse(200, task)).toEqual(save);
    expect(mapCreateResponse(500, undefined)).toEqual(save);
  });
});
