# Verification — 001 Task list and create form on the start page

**Result:** pass
**Commit:** 57f1b77 · **Base:** 438d3f9 · **Trace:** 7/7 criteria named by tests

| Criterion | Verdict | Tests | Implementation | Notes |
|---|---|---|---|---|
| AC-001.1 | met | `tests/page.test.tsx::HomePage AC-001.1 renders the Tasks heading and lists the tasks the API returns, in order`; `tests/task-board.test.tsx::TaskBoard list AC-001.1 lists every task in the given order ...`; `tests/tasks-api.test.ts::listTasks AC-001.1 returns the tasks in API order from GET {base}/tasks ...` | `app/page.tsx` (`listTasks()` into `TaskBoard`); `lib/tasks/api.ts:54`; `app/_components/task-board.tsx:128-131` | Order, title, `YYYY-MM-DD` in `<time dateTime>`, "No due date" all asserted; URL `http://api.test/tasks` asserted. |
| AC-001.2 | met | `tests/page.test.tsx::AC-001.2 shows No tasks yet when the API returns []`; `tests/task-board.test.tsx::AC-001.2 shows No tasks yet for an empty list`; `tests/tasks-api.test.ts::AC-001.2 returns an empty list for 200 []` | `app/_components/task-board.tsx:125` | Also asserts no list is rendered. |
| AC-001.3 | met | `tests/task-board.test.tsx::AC-001.3 sends {title, due_date}, appends the task, empties the form and focuses the title` (+ due_date null, untrimmed, double press); `tests/actions.test.ts::AC-001.3 posts {title, due_date} ...`, `... normalises an empty or missing due_date to null`; `tests/tasks-api.test.ts::postTask AC-001.3 posts exactly {title, due_date} as JSON once, with a 5 s timeout` | `app/_components/task-board.tsx:43,50-54`; `app/actions.ts:9`; `lib/tasks/api.ts:78-85` | Exact JSON body, POST method, single call, append as last item, both fields emptied asserted along the whole chain. |
| AC-001.4 | met | `tests/task-board.test.tsx::AC-001.4 rejects a title that is %s without calling createTask` (empty, whitespace, 201 chars); `tests/actions.test.ts::AC-001.4 re-validates the title without calling the API`; `tests/tasks-validation.test.ts::validateTitle AC-001.4 ...` | `app/_components/task-board.tsx:32,91`; `app/actions.ts:9`; `lib/tasks/validation.ts:9` | Message at `#task-title-error` with `aria-describedby`, title and due date kept, `createTask` / `fetch` never called. |
| AC-001.5 | met | `tests/tasks-api.test.ts::AC-001.5 maps a 422 naming title to the title error`, `mapCreateResponse AC-001.5 ... (array or dotted loc)`; `tests/actions.test.ts::AC-001.5 passes a 422 naming title through ...`; `tests/task-board.test.tsx::AC-001.5 shows the title message ... and keeps the values` | `lib/tasks/api.ts:33`; `app/_components/task-board.tsx:55-58,91` | The board test checks the text, not its id; the placement at the title field is the same element pinned by the AC-001.4 test and checked by `tests/contract.test.ts` through `tests/contract/adapter.ts` (`#task-title-error`). |
| AC-001.6 | met | `tests/page.test.tsx::AC-001.6 still renders and shows the load error on %s` (refused, timeout, 503, 500, non-list, non-JSON); `tests/task-board.test.tsx::AC-001.6 shows the load error in place of the list ...`; `tests/tasks-api.test.ts::listTasks AC-001.6 ...` (non-200, invalid bodies, refused/timeout; 5 s via `AbortSignal.timeout(5000)` in the AC-001.1 test) | `lib/tasks/api.ts:59-66`; `app/_components/task-board.tsx:123` | `HomePage` renders without throwing in every failure, so the page answers 200; the API `detail` text is asserted absent. |
| AC-001.7 | met | `tests/task-board.test.tsx::AC-001.7 shows the save error in an alert and keeps the values and the list`, `... treats a rejected createTask like a save failure ...`; `tests/tasks-api.test.ts::AC-001.7 never retries and maps failures to the save error`, `mapCreateResponse AC-001.7 ...`; `tests/actions.test.ts::AC-001.7 ...` | `lib/tasks/api.ts:31-43,78-85`; `app/actions.ts`; `app/_components/task-board.tsx:61,102` | Refused, TimeoutError, 503, non-JSON 502, 422 on another field, bad 201 body all map to "save"; text in `role="alert"`, values kept, one fetch call. |

## Non-goals

The spec lists none. No template-owned layout (header, footer, navigation) changed; only the starter page content in `app/page.tsx` was replaced, as ux.md asks. ✔

## Deviations from the plan

- `tests/tasks-api.test.ts`, `tests/tasks-validation.test.ts` are in no task's `files`: the acceptance tests written before the build (commit `0d86b73`); acceptable.
- `contract/001-persistent-tasks-in-postgres-with-a-web.json`, `docs/backlog.md` and the spec docs are in no task's `files`: written by the spec step (`625e992`), not by the build; acceptable. The generated backlog row still reads `approved` while the spec is `building`; cosmetic, refreshed by `cplat spec index`.
- All four tasks are `done: true`. ux.md S1 screens and states (list success/empty/error/after-201; form empty/pending/success/title error/save error) are all present in `app/_components/task-board.tsx`.

## Contract

Matches `design.md`: signatures in `lib/tasks/types.ts`, `lib/tasks/validation.ts`, `lib/tasks/api.ts`, `app/actions.ts`, `TaskBoard` props, `page.tsx` (`force-dynamic`, metadata "Tasks"); 5 s timeout, no retry, `cache: "no-store"`, `TASK_API_URL` read per call and documented in `docs/env-vars.md`. ✔

## Smoke tests

- `e2e/smoke.spec.ts` "the root page loads at the base URL @smoke" (template check) passes without the feature: it asserts any `h1`. The new read-only check (heading "All tasks", no load error) and the `@writes` add-task check do need the feature.

## Mutation check (report only)

Skipped: no mutation check for shape web-nextjs yet.
