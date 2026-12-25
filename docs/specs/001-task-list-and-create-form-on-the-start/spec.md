---
spec_id: 001-task-list-and-create-form-on-the-start
title: Task list and create form on the start page
status: done
priority: P1
shape: web-nextjs
parent: ika100-demo/taskboard53-gitops:001-persistent-tasks-in-postgres-with-a-web
---

# 001 — Task list and create form on the start page

## Problem

The Task API of taskboard53 keeps tasks in its memory only: every restart or redeploy loses them, and two running instances each see different tasks. People also have no way to use the system except by calling the API directly; the web UI exists but shows nothing. This spec makes tasks durable in a Postgres database shared by every API instance, and gives people a page in the web UI to see all tasks and create new ones.

## System context

Slice of the system plan `001-persistent-tasks-in-postgres-with-a-web` in `ika100-demo/taskboard53-gitops` for `taskboard53-web` (web-nextjs). The system criteria and the contract below are binding: every criterion of this spec implements one of them and names it: `(system AC-<NNN>.<n>)`.

### System criteria

- **AC-001.4** Given tasks exist, when a person opens the start page of the web UI, then it lists every task with its title and its due date (written `YYYY-MM-DD`, or "No due date" when it has none), oldest first; given no task exists, the page shows "No tasks yet".
- **AC-001.5** Given the start page of the web UI, when a person enters a title and optionally picks a due date in the form and presses "Add task", then the new task appears at the end of the list without a manual reload, the form is emptied, and `GET /tasks` on the Task API contains the task with that title and due date.
- **AC-001.6** Given the form on the start page, when a person submits a title that is empty, whitespace only or longer than 200 characters, then the page shows "Title must be 1 to 200 characters" at the title field, the entered values stay in the form, and no task is created.
- **AC-001.7** Given the Task API is unreachable or answers with an error, when a person opens the start page, then the page still loads and shows "Tasks could not be loaded. Please try again later." instead of the list; when a person submits the form in that state, the page shows "The task could not be saved. Please try again." and the entered values stay in the form.

### Contract

The Task API (`taskboard53-api`) is called only by the web app's server (never by the browser), at the base URL
in `TASK_API_URL` (in-cluster `http://taskboard53-api`, Service port 80). JSON over HTTP, `Content-Type:
application/json`, no authentication (spec non-goal). The paths, fields and 422 answers are unchanged from the
API's spec 001.

**Task** object: `{"id": string (opaque, non-empty), "title": string (1 to 200 characters, not whitespace only, returned exactly as sent), "due_date": string "YYYY-MM-DD" | null}`.

### `GET /tasks`

| Status | Body | Meaning |
|---|---|---|
| 200 | JSON array of Task, oldest first (creation order), no paging | the list; `[]` when there are none |
| 503 | `{"detail": "database unavailable"}` | the database is unreachable |

### `POST /tasks`

Request body: `{"title": string, "due_date": "YYYY-MM-DD" | null}` (`due_date` may be left out; other fields are
ignored). The web sends `due_date: null` when no date is picked.

| Status | Body | Meaning |
|---|---|---|
| 201 | the created Task | stored; it is in every following `GET /tasks`, on any instance |
| 422 | FastAPI validation error (see Errors) | invalid input; nothing stored |
| 503 | `{"detail": "database unavailable"}` | the database is unreachable; nothing stored |

### Probes (platform, not the web)

`/health` answers 200 while the process runs, also during a database outage; `/ready` answers 503 while the
database is unreachable and 200 once it is reachable again.

No events.

### Rules

```yaml
rules:
  - id: title-required
    endpoint: POST /tasks
    field: title
    kind: required
    value: true
    code: missing
    provider: taskboard53-api
    consumers: [taskboard53-web]
  - id: title-min
    endpoint: POST /tasks
    field: title
    kind: min_length
    value: 1
    code: string_too_short
    provider: taskboard53-api
    consumers: [taskboard53-web]
  - id: title-max
    endpoint: POST /tasks
    field: title
    kind: max_length
    value: 200
    code: string_too_long
    provider: taskboard53-api
    consumers: [taskboard53-web]
```

Prose rules no tool checks:

- A title of whitespace only is rejected by the API with 422, `loc: ["body", "title"]`, `type: value_error`; the
  web rejects it before sending (spec A5).
- `due_date` is a real calendar date `YYYY-MM-DD` (past dates accepted) or null; otherwise the API answers 422 at
  `due_date`. The web picks it with a date field, so only valid dates are sent.
- The title is stored and returned exactly as sent (no trimming), on both sides.

### Errors

`service-python` provider:

```yaml
errors:
  status: 422
  body: {list: detail, field: loc, rule: type, message: msg}
  unlisted: {message: "The task could not be saved. Please try again."}
  shown: {taskboard53-web: fixed}
```

The web keeps its own messages (`shown: fixed`): a 422 whose `detail[].loc` ends in `title` shows "Title must be 1
to 200 characters" at the title field. Every other answer to `POST /tasks` the contract does not map to a field
(503, a 422 not naming `title`, any other status, a body that is not JSON, a timeout, a refused connection) shows
"The task could not be saved. Please try again." and keeps the entered values. For `GET /tasks`, anything other
than 200 with a JSON array (503, other status, invalid body, timeout, refused connection) shows "Tasks could not be
loaded. Please try again later." in place of the list, and the page itself still answers 200. The web never shows
the API's `detail` text to the person.

### Timeouts

- Web server -> `GET /tasks`: 5 s total, no retry; on timeout the page renders with the load error above.
- Web server -> `POST /tasks`: 5 s total, never retried (a retry could create the task twice); on timeout the save
  error above is shown.
- Task API -> Postgres: connect timeout 3 s and statement timeout 3 s, so that the API answers 503
  `database unavailable` within 5 s when the database is down or hangs; the API reconnects on the next request
  (no restart needed) and `/ready` turns 200 again by itself.
- When every API instance is not ready (database down), the in-cluster Service has no endpoints and the web sees a
  refused connection or timeout; it treats that like any other failure above.

### Contract rules

Copy: `contract/001-persistent-tasks-in-postgres-with-a-web.json`, from plan `001-persistent-tasks-in-postgres-with-a-web` at `ika100-demo/taskboard53-gitops@3cba190`. The repo's contract check reads it.

| Rule | Endpoint | Field | Kind | Value | Status | Code | Role |
|---|---|---|---|---|---|---|---|
| title-max | POST /tasks | title | max_length | 200 | 422 | string_too_long | consumer |
| title-min | POST /tasks | title | min_length | 1 | 422 | string_too_short | consumer |
| title-required | POST /tasks | title | required | True | 422 | missing | consumer |

Errors: status 422; body `detail[]` of objects with `loc`, `type`, `msg`; the message shown: the repo's own message at the field; responses the contract does not list: show "The task could not be saved. Please try again.".

### Provided by the system

The gitops part of this plan wires these for this repo; rely on them, do not ask for them again:

- env `TASK_API_URL=http://taskboard53-api`

### Notes for this repo

The browser never calls the Task API: the page fetches the list on the server, and the form submits
through the web app's own server (server action or route handler) that calls TASK_API_URL. Local default
for TASK_API_URL: http://localhost:8080; document it in docs/env-vars.md.

## Stories

<!-- As a <persona>, I want <goal>, so that <benefit>. -->

## Acceptance criteria

- **AC-001.1** Given the Task API at TASK_API_URL answers GET /tasks with 200 and tasks, when a person opens the start page /, then it lists every task with its title and its due date as YYYY-MM-DD, or "No due date" when due_date is null, in the order the API returns (oldest first) (system AC-001.4)
- **AC-001.2** Given GET /tasks answers 200 with [], when a person opens the start page, then it shows "No tasks yet" (system AC-001.4)
- **AC-001.3** Given the start page, when a person enters a valid title, optionally picks a due date in the date field and presses "Add task", then POST /tasks is sent to the Task API with {title, due_date (YYYY-MM-DD or null)}, and on 201 the returned task appears at the end of the list without a reload and the form is emptied (system AC-001.5)
- **AC-001.4** Given the form, when a person presses "Add task" with a title that is empty, whitespace only or longer than 200 characters, then "Title must be 1 to 200 characters" is shown at the title field, the entered title and due date stay in the form, and no POST /tasks is sent (system AC-001.6)
- **AC-001.5** Given the Task API answers POST /tasks with 422 naming the field title, when a person presses "Add task", then "Title must be 1 to 200 characters" is shown at the title field and the entered values stay in the form (system AC-001.6)
- **AC-001.6** Given GET /tasks is unreachable, slower than 5 seconds, or answers anything other than 200 with a JSON array, when a person opens the start page, then the page loads with status 200 and shows "Tasks could not be loaded. Please try again later." instead of the list (system AC-001.7)
- **AC-001.7** Given POST /tasks is unreachable, slower than 5 seconds, or answers anything other than 201 or a 422 naming title, when a person presses "Add task" with a valid title, then the page shows "The task could not be saved. Please try again." and the entered title and due date stay in the form (system AC-001.7)

## Non-goals

## Assumptions

<!-- Spec 149: decisions taken by default, approved with the spec. One bullet each: - **A1** <the decision> (other option: <…>; affects AC-…). A revised one is struck through (~~…~~), never deleted. -->

## Open questions

<!-- Only what may not be decided by default (spec 149): security or access, money, destroying or migrating data, or a request too ambiguous to build. Approval is refused while any is open. Strike answered ones (~~…~~) and fold the answer into the criteria. -->

<!-- Priority levels (spec 196) for the product-manager's PRIORITY line: P0 an outage, data loss, a security problem, or something that blocks all other work; P1 a normal bug or feature; the fallback when nothing signals urgency; P2 cosmetic, a convenience, or something with an easy workaround. A reason is "P<n>: <phrase>", one of: P0: outage, data loss, security problem, blocks all other work; P1: normal bug or feature; P2: cosmetic, convenience, easy workaround. -->

## Changelog

- 2026-12-25 created from the system plan, with its criteria (spec 147)
- 2026-12-25 approved
- 2026-12-25 building
- 2026-12-25 done
