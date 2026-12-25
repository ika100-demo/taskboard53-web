---
spec_id: 001-task-list-and-create-form-on-the-start
shape: web-nextjs
spec_hash: 0b1bb85c4afe
summary: Start page lists the Task API's tasks server-side and adds tasks through a Server Action, with the contract's error mapping
tasks:
  - id: t1
    title: Add the server-only Task API client, task types and title validation
    files: [lib/tasks/types.ts, lib/tasks/validation.ts, lib/tasks/api.ts, docs/env-vars.md, tests/lib/tasks-validation.test.ts, tests/lib/tasks-api.test.ts]
    covers: [AC-001.1, AC-001.4, AC-001.5, AC-001.6, AC-001.7]
    parallel_safe: true
    depends_on: []
    done: true
  - id: t2
    title: Add the createTask Server Action
    files: [app/actions.ts, tests/actions.test.ts]
    covers: [AC-001.3, AC-001.4, AC-001.5, AC-001.7]
    parallel_safe: true
    depends_on: [t1]
    done: true
  - id: t3
    title: Add the TaskBoard client component and wire the contract adapter
    files: [app/_components/task-board.tsx, app/globals.css, tests/contract/adapter.ts, tests/task-board.test.tsx]
    covers: [AC-001.1, AC-001.2, AC-001.3, AC-001.4, AC-001.5, AC-001.6, AC-001.7]
    parallel_safe: true
    depends_on: [t1]
    done: true
  - id: t4
    title: Replace the starter start page with the task board
    files: [app/page.tsx, app/_components/feature-card.tsx, app/_components/icons.tsx, tests/page.test.tsx, e2e/home.spec.ts, e2e/smoke.spec.ts]
    covers: [AC-001.1, AC-001.2, AC-001.3, AC-001.6]
    parallel_safe: true
    depends_on: [t2, t3]
    done: true
---

# Plan — 001 Task list and create form on the start page

Design: [design.md](design.md) (module contracts, test hooks). UX: [ux.md](ux.md). Levels: t1 → t2, t3 → t4.

## t1 — Add the server-only Task API client, task types and title validation

**Files:** lib/tasks/types.ts, lib/tasks/validation.ts, lib/tasks/api.ts, docs/env-vars.md, tests/lib/tasks-validation.test.ts, tests/lib/tasks-api.test.ts
**Covers:** AC-001.1, AC-001.4, AC-001.5, AC-001.6, AC-001.7
**Goal:** one tested place that talks to the Task API and turns every answer into `TaskListResult` / `CreateTaskResult`, plus the shared title check and the exact user-facing texts.

**Implementation notes:**
- Signatures and constants exactly as design.md "Contract" (`types.ts`, `validation.ts`, `api.ts`).
- `validateTitle`: not a string, `trim() === ""`, or `[...title].length > 200` → `TITLE_MESSAGE`; never trims what is sent.
- `taskApiUrl()` reads `process.env.TASK_API_URL` on every call, default `http://localhost:8080`, strips a trailing `/`.
- `listTasks`: `fetch(base + "/tasks", { cache: "no-store", headers: { Accept: "application/json" }, signal: AbortSignal.timeout(5000) })`; ok only for 200 + JSON array whose every item is a valid Task; every other path (non-200, JSON parse error, wrong shape, abort, refused) → `{ ok: false }`, never throws.
- `postTask`: `POST` with `Content-Type: application/json`, body `{ title, due_date }`, same timeout, no retry; result via `mapCreateResponse`; thrown fetch errors → `{ ok: false, error: "save" }`.
- `mapCreateResponse`: 201 + valid Task → ok; 422 with `detail` array holding an item whose `loc` names `title` (array last element, or string last dotted part) → `"title"`; everything else → `"save"`.
- Log failures with `logger.warn("task api call failed", { op, status, reason })` from `@/lib/logger`; no `detail` text reaches a result.
- `docs/env-vars.md`: new "Task API" section, `TASK_API_URL`, default `http://localhost:8080`, deployed `http://taskboard53-api` (server-only, never `NEXT_PUBLIC_`).
- Unit tests stub `globalThis.fetch` (`vi.stubGlobal`) and `process.env` (`vi.stubEnv`): 200 list, `[]`, 503, non-array, malformed item, abort, refused; 201, 201 bad body, 422 `loc` array and string, 422 other field, 503, non-JSON.

**Done when:** the acceptance tests on the validation and mapping parts of AC-001.4 to AC-001.7 that import only `lib/tasks/*` pass, and the unit tests pass.

## t2 — Add the createTask Server Action

**Files:** app/actions.ts, tests/actions.test.ts
**Covers:** AC-001.3, AC-001.4, AC-001.5, AC-001.7
**Goal:** the server-side entry the form calls; the browser never reaches `TASK_API_URL`.

**Implementation notes:**
- `"use server"` module exporting only `async function createTask(input: NewTask): Promise<CreateTaskResult>`.
- Re-run `validateTitle(input.title)`; on failure return `{ ok: false, error: "title" }` with no fetch.
- Normalise `due_date` as design.md says (`""`/`undefined`/`null` → `null`; `YYYY-MM-DD` kept; anything else → `"save"`, no fetch).
- Delegate to `postTask`; wrap in try/catch → `"save"`.
- Unit tests stub `fetch`: asserts URL `${TASK_API_URL}/tasks`, method, exact JSON body (untrimmed title, `due_date: null` when empty), and no fetch for invalid title or forged date.

**Done when:** acceptance tests for AC-001.3 (request sent with `{title, due_date}`) and the "no POST sent" part of AC-001.4 that call `createTask` pass, and the unit tests pass.

## t3 — Add the TaskBoard client component and wire the contract adapter

**Files:** app/_components/task-board.tsx, app/globals.css, tests/contract/adapter.ts, tests/task-board.test.tsx
**Covers:** AC-001.1, AC-001.2, AC-001.3, AC-001.4, AC-001.5, AC-001.6, AC-001.7
**Goal:** both sections of ux.md S1 with every list and form state, focus rule and live region, driven by props.

**Implementation notes:**
- `"use client"`; props `{ initial: TaskListResult; createTask }` (design.md); imports only `lib/tasks/types` and `lib/tasks/validation`, never `lib/tasks/api` or `app/actions`.
- Section "Add a task": `<form noValidate onSubmit>`, controlled title and due-date inputs with the ids, labels and ARIA of the design's hook table; button "Add task" (`.btn .btn-primary`), `aria-disabled` while pending with a `useRef` guard against a second press.
- Submit flow exactly as the design pseudocode; each press first clears field message, form message and status line; focus via refs (title on title error and after 201; stays on button on save error).
- Section "All tasks": `<ol aria-labelledby>` of `<li>` (title as returned, `<time dateTime={d}>{d}</time>` or muted "No due date"), or `EMPTY_MESSAGE`, or `LOAD_ERROR_MESSAGE`; after a 201 append in API order, "No tasks yet" becomes a one-item list, load-error state keeps its message.
- Field and form messages carry a leading `aria-hidden` "!"; status line `role="status" aria-live="polite"`; form message `role="alert"`.
- `app/globals.css`: field layout, `.field-error`, `.form-error`, `.task-list` rows, using existing tokens (`--text`, `--muted`, `--surface`), AA contrast in both themes, no new animation; `.card` reused without hover lift.
- `tests/contract/adapter.ts` wired as design.md "Contract adapter" (use `mapCreateResponse` from `@/lib/tasks/api`, `validateTitle` from `@/lib/tasks/validation`); assert with `findBy`/`waitFor` (CLAUDE.md "Timing").
- Unit tests render `TaskBoard` with stub `createTask` for pending/double press, focus moves and the load-error-after-201 case.

**Done when:** `tests/contract.test.ts` passes, the component-level acceptance tests for AC-001.1 to AC-001.7 pass, and the unit tests pass.

## t4 — Replace the starter start page with the task board

**Files:** app/page.tsx, app/_components/feature-card.tsx, app/_components/icons.tsx, tests/page.test.tsx, e2e/home.spec.ts, e2e/smoke.spec.ts
**Covers:** AC-001.1, AC-001.2, AC-001.3, AC-001.6
**Goal:** `/` is the task board: list fetched on the server, form posting through the Server Action, page 200 in every list state.

**Implementation notes:**
- `app/page.tsx`: `export const dynamic = "force-dynamic"`, `metadata = { title: "Tasks" }`, async default export rendering `<main id="main-content">`, `h1` "Tasks", `<TaskBoard initial={await listTasks()} createTask={createTask} />`.
- Delete `app/_components/feature-card.tsx` and `app/_components/icons.tsx` (no other importer; coverage counts `app/**`).
- Rewrite `tests/page.test.tsx` for the new page: `render(await HomePage())` with stubbed `fetch` (list, empty, 503), main landmark id, one `h1` "Tasks", `h2`s "Add a task" and "All tasks".
- `e2e/home.spec.ts`: h1 is now "Tasks"; drop the "Check health" link assertion, keep the `/api/health` request check, 404 and phone-width checks (without a Task API locally the page shows the load error, still 200).
- `e2e/smoke.spec.ts`: keep the root check; add a read-only `@smoke` test that "All tasks" is visible and the load-error text is not; add an `@smoke @writes` test that adds `smoke-<uuid>` via the form (after `gotoHydrated`) and sees it as the last list item.

**Done when:** all acceptance tests for AC-001.1 to AC-001.7 pass (including page-level ones that render `HomePage`), `devbox run ci` is green (coverage ≥ 80 % on `app/**`), and `devbox run e2e` passes.
