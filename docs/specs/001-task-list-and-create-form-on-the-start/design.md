# Design — 001 Task list and create form on the start page

## Decisions

- **The browser never calls the Task API.** The start page is an async Server Component that calls `GET /tasks` while it renders; the form submits through a Server Action (`app/actions.ts`) that calls `POST /tasks`. A Server Action needs no new public route, uses Next.js's built-in action origin check, and keeps `TASK_API_URL` server-only (system contract, "Notes for this repo").
- **One server-only Task API client** in `lib/tasks/api.ts` owns the base URL, the 5 s timeout and the mapping of every API answer to a small result union. The page and the action only see `TaskListResult` / `CreateTaskResult`, never HTTP, so the mapping of the system contract's Errors table lives in one tested place (AC-001.5, AC-001.6, AC-001.7).
- **The client component gets the create function as a prop** (`TaskBoard({ initial, createTask })`); the page passes the Server Action. Tests and the contract adapter pass a stub, so the form is testable in jsdom without a network (contract check, AC-001.3 to AC-001.7).
- **`TASK_API_URL` is read on every call, never at module load or build time**, and the page is `dynamic = "force-dynamic"`: `next build` must not call the API (it would prerender the error state), and an e2e run can point the started app at a stub API through the environment.
- **Title length counts Unicode code points** (`[...title].length`), as the provider (Pydantic) does, so a title with emoji is judged the same on both sides. The title is never trimmed; "whitespace only" is `title.trim() === ""`.
- **A malformed 200 list (not an array, or an item without a non-empty string `id`, a string `title`, and `due_date` string or null) is the load error**, and a 201 whose body is not a Task is the save error: the contract treats every unlisted answer as a failure.
- **The starter page content goes**: `app/_components/feature-card.tsx` and `app/_components/icons.tsx` are deleted, because nothing else imports them and coverage (`app/**`) would count them as uncovered (UX: "no longer used on this page").
- No ADR: the server-side-only access to the Task API is the system plan's decision, and the rest is local to this page.

## Modules

| Module | Responsibility | New / changed |
|---|---|---|
| `lib/tasks/types.ts` | `Task`, `NewTask`, `TaskListResult`, `CreateTaskResult` | new |
| `lib/tasks/validation.ts` | the five user-facing texts, `validateTitle` (shared by browser and server) | new |
| `lib/tasks/api.ts` | server-only Task API client: `taskApiUrl`, `listTasks`, `postTask`, response mapping, structured logging of failures | new |
| `app/actions.ts` | `"use server"` `createTask`: re-validates, normalises `due_date`, calls `postTask` | new |
| `app/_components/task-board.tsx` | `"use client"` form + list (both sections of S1), all form states and focus rules of ux.md | new |
| `app/page.tsx` | async Server Component: `h1` "Tasks", calls `listTasks`, renders `TaskBoard` | changed (starter content replaced) |
| `app/globals.css` | field layout, field/form messages, list rows, from existing tokens | changed |
| `tests/contract/adapter.ts` | wires the contract check to `validateTitle` and `TaskBoard` | changed |
| `docs/env-vars.md` | documents `TASK_API_URL` | changed |

## Contract

### Upstream (Task API, binding from the system plan)

As in the spec's System context: `GET /tasks`, `POST /tasks` at `TASK_API_URL`, `Content-Type: application/json`, 5 s total per call (`AbortSignal.timeout(5000)`), `POST` never retried, `GET` with `cache: "no-store"`. The request body of `POST /tasks` is exactly `{"title": <as typed>, "due_date": "YYYY-MM-DD" | null}`.

### `lib/tasks/types.ts`

```ts
export type Task = { id: string; title: string; due_date: string | null };
export type NewTask = { title: string; due_date: string | null };
export type TaskListResult = { ok: true; tasks: Task[] } | { ok: false };
export type CreateTaskResult =
  | { ok: true; task: Task }
  | { ok: false; error: "title" }   // browser/server check failed, or 422 naming title
  | { ok: false; error: "save" };   // every other outcome
```

### `lib/tasks/validation.ts`

```ts
export const TITLE_MESSAGE = "Title must be 1 to 200 characters";
export const SAVE_ERROR_MESSAGE = "The task could not be saved. Please try again.";
export const LOAD_ERROR_MESSAGE = "Tasks could not be loaded. Please try again later.";
export const EMPTY_MESSAGE = "No tasks yet";
export const NO_DUE_DATE = "No due date";
export const TITLE_MAX = 200;
/** TITLE_MESSAGE when title is not a string, empty, whitespace only, or longer than 200 code points; else null. */
export function validateTitle(title: unknown): string | null;
```

### `lib/tasks/api.ts` (server only; never imported by a `"use client"` module)

```ts
export const TASK_API_TIMEOUT_MS = 5000;
export const DEFAULT_TASK_API_URL = "http://localhost:8080";
/** process.env.TASK_API_URL (read per call) or the default, without a trailing "/". */
export function taskApiUrl(): string;
/** GET {base}/tasks. ok only for 200 with a JSON array of valid Task; anything else (status, body, timeout, refused) -> { ok: false }. Never throws. */
export async function listTasks(): Promise<TaskListResult>;
/** POST {base}/tasks with the body above. Never throws, never retries. */
export async function postTask(input: NewTask): Promise<CreateTaskResult>;
/** Pure mapping used by postTask: 201 + valid Task -> ok; 422 whose detail[] has an item with loc naming title -> "title"; else "save". */
export function mapCreateResponse(status: number, body: unknown): CreateTaskResult;
```

`loc` names `title` when it is an array whose last element is `"title"` (`["body","title"]`) or a string whose last dotted part is `"title"` (the contract check sends `"title"`). Failures are logged with `logger.warn("task api call failed", { op: "list" | "create", status?, reason })`; the API's `detail` text is never shown to the person.

### `app/actions.ts`

```ts
"use server";
/** validateTitle fails -> { ok: false, error: "title" } without an API call; then due_date is normalised (below);
 *  then returns postTask({ title, due_date }). Any thrown error -> { ok: false, error: "save" }. */
export async function createTask(input: NewTask): Promise<CreateTaskResult>;
```

`due_date`: `""`, `undefined` or `null` becomes `null`; a string matching `^\d{4}-\d{2}-\d{2}$` is sent as is; any other value returns `{ ok: false, error: "save" }` without calling the API (the date field only produces valid values, so this only guards forged calls).

### `app/_components/task-board.tsx`

```ts
"use client";
export type TaskBoardProps = {
  initial: TaskListResult;
  createTask: (input: NewTask) => Promise<CreateTaskResult>;
};
export function TaskBoard(props: TaskBoardProps): JSX.Element;
```

Renders, in order, section "Add a task" and section "All tasks" exactly as ux.md S1 describes. Stable hooks for tests:

| Element | Accessible handle |
|---|---|
| title input | label "Title" (`id="task-title"`, `name="title"`, no `required`, no `maxLength`) |
| title message | `id="task-title-error"`, text `TITLE_MESSAGE`; input gets `aria-invalid="true"` and `aria-describedby="task-title-error"` while shown |
| due date input | label "Due date (optional)" (`id="task-due-date"`, `type="date"`, `name="due_date"`) |
| form message | `role="alert"`, text `SAVE_ERROR_MESSAGE` (element present only while shown) |
| submit | button "Add task", `aria-disabled="true"` while pending; a press while pending is ignored |
| status line | `role="status"` (`aria-live="polite"`): "Saving…", "Task added.", or empty |
| list | `<ol aria-labelledby>` named "All tasks"; one `<li>` per task: title text, then `<time dateTime>` `YYYY-MM-DD` or `NO_DUE_DATE` |
| empty / load error | text `EMPTY_MESSAGE` / `LOAD_ERROR_MESSAGE` in the "All tasks" section, in place of the list |

Submit pseudocode:

```
onSubmit(e): e.preventDefault(); if pendingRef: return
  clear field message, form message, status
  if validateTitle(title): show title message, focus title; return       # no createTask call (AC-001.4)
  pending; status "Saving…"
  result = await createTask({ title, due_date: dueDate || null }) catch -> { ok:false, error:"save" }
  ok      -> if list state ok: append result.task; empty both fields; status "Task added."; focus title (AC-001.3)
  "title" -> show title message, focus title, values kept (AC-001.5)
  "save"  -> show form message, values kept (AC-001.7)
  not pending
```

In the load-error state a 201 keeps the load message (ux.md States, "After a 201").

### `app/page.tsx`

```ts
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Tasks" };
export default async function HomePage(): Promise<JSX.Element>;
// <main id="main-content"><h1>Tasks</h1><TaskBoard initial={await listTasks()} createTask={createTask} /></main>
```

Tests render it with `render(await HomePage())` after stubbing `globalThis.fetch`; the page answers 200 in every list state because `listTasks` never throws (AC-001.6).

### Contract adapter (`tests/contract/adapter.ts`)

- `base("POST /tasks")` returns `{ title: "x", due_date: null }`.
- `validate(_, body)` returns `{ title: TITLE_MESSAGE }` when `validateTitle(body.title)` fails, else `{}`.
- `showResponse(_, { status, body })` renders `TaskBoard` with `initial: { ok: true, tasks: [] }` and `createTask: async () => mapCreateResponse(status, body)`, submits a valid title, waits for the status line to leave "Saving…", and returns `{ fields: { title: <text of #task-title-error> } | {}, form: <text of role=alert> }`.

## Data

None in this repo; tasks live in the Task API.

## Configuration

`TASK_API_URL` (default `http://localhost:8080`; deployed value `http://taskboard53-api`, wired by the system's gitops part). Documented in `docs/env-vars.md` under a new "Task API" section. Not `NEXT_PUBLIC_`.
