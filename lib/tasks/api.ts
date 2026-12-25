import { logger } from "@/lib/logger";
import type { CreateTaskResult, NewTask, Task, TaskListResult } from "@/lib/tasks/types";

export const TASK_API_TIMEOUT_MS = 5000;
export const DEFAULT_TASK_API_URL = "http://localhost:8080";

/** process.env.TASK_API_URL (read per call) or the default, without a trailing "/". */
export function taskApiUrl(): string {
  const base = process.env.TASK_API_URL || DEFAULT_TASK_API_URL;
  return base.endsWith("/") ? base.replace(/\/+$/, "") : base;
}

function isTask(value: unknown): value is Task {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === "string" &&
    v.id !== "" &&
    typeof v.title === "string" &&
    (typeof v.due_date === "string" || v.due_date === null)
  );
}

function locNamesTitle(loc: unknown): boolean {
  if (Array.isArray(loc)) return loc[loc.length - 1] === "title";
  if (typeof loc === "string") return loc.split(".").pop() === "title";
  return false;
}

/** Pure mapping used by postTask: 201 + valid Task -> ok; 422 whose detail[] has an item with loc naming title -> "title"; else "save". */
export function mapCreateResponse(status: number, body: unknown): CreateTaskResult {
  if (status === 201 && isTask(body)) return { ok: true, task: body };
  if (status === 422 && typeof body === "object" && body !== null) {
    const detail = (body as { detail?: unknown }).detail;
    if (
      Array.isArray(detail) &&
      detail.some((item) => typeof item === "object" && item !== null && locNamesTitle((item as { loc?: unknown }).loc))
    ) {
      return { ok: false, error: "title" };
    }
  }
  return { ok: false, error: "save" };
}

function failed(op: "list" | "create", reason: string, status?: number): void {
  logger.warn("task api call failed", { op, status, reason });
}

function reasonOf(err: unknown): string {
  return err instanceof Error ? err.name : "unknown";
}

/** GET {base}/tasks. ok only for 200 with a JSON array of valid Task; anything else -> { ok: false }. Never throws. */
export async function listTasks(): Promise<TaskListResult> {
  try {
    const res = await fetch(`${taskApiUrl()}/tasks`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(TASK_API_TIMEOUT_MS),
    });
    if (res.status !== 200) {
      failed("list", "status", res.status);
      return { ok: false };
    }
    const body: unknown = await res.json();
    if (!Array.isArray(body) || !body.every(isTask)) {
      failed("list", "invalid body", res.status);
      return { ok: false };
    }
    return { ok: true, tasks: body };
  } catch (err) {
    failed("list", reasonOf(err));
    return { ok: false };
  }
}

/** POST {base}/tasks. Never throws, never retries. */
export async function postTask(input: NewTask): Promise<CreateTaskResult> {
  try {
    const res = await fetch(`${taskApiUrl()}/tasks`, {
      method: "POST",
      cache: "no-store",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ title: input.title, due_date: input.due_date }),
      signal: AbortSignal.timeout(TASK_API_TIMEOUT_MS),
    });
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }
    const result = mapCreateResponse(res.status, body);
    if (!result.ok && result.error === "save") failed("create", "unexpected answer", res.status);
    return result;
  } catch (err) {
    failed("create", reasonOf(err));
    return { ok: false, error: "save" };
  }
}
