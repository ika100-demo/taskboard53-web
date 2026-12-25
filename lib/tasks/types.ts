export type Task = { id: string; title: string; due_date: string | null };
export type NewTask = { title: string; due_date: string | null };
export type TaskListResult = { ok: true; tasks: Task[] } | { ok: false };
export type CreateTaskResult =
  | { ok: true; task: Task }
  | { ok: false; error: "title" } // browser/server check failed, or 422 naming title
  | { ok: false; error: "save" }; // every other outcome
