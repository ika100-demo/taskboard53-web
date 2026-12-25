---
spec_id: 001-task-list-and-create-form-on-the-start
spec_hash: 0b1bb85c4afe
---

# UX — 001 Task list and create form on the start page

One screen: the start page `/` becomes the task board. The starter content (hero, "What's included", "Get started") is
replaced; the root layout (skip link, `SiteHeader` with its Health / Ready / Metrics links, `SiteFooter`, hydration
marker) stays as it is. The spec has no stories, so the flows below follow the person's tasks as the criteria describe
them.

## Flows

### F1 — See all tasks

1. The person opens `/`. The server fetches `GET /tasks` (at most 5 s) before it sends the page; the browser never
   calls the Task API. (AC-001.1, AC-001.6)
2. If the API answers 200 with tasks, the "All tasks" section lists each task in the order received (oldest first,
   so the newest is last): its title, then its due date as `YYYY-MM-DD`, or "No due date". (AC-001.1)
3. If the API answers 200 with `[]`, the section shows "No tasks yet". (AC-001.2)
4. If the API is unreachable, slower than 5 s, or answers anything other than 200 with a JSON array, the page still
   loads (HTTP 200) and the section shows "Tasks could not be loaded. Please try again later." in place of the list.
   The form stays available. (AC-001.6)

### F2 — Add a task

1. On `/`, the person moves to the "Add a task" form, types a title in "Title" and optionally picks a date in
   "Due date (optional)". (AC-001.3)
2. The person presses "Add task" (click, or Enter in either field). (AC-001.3)
3. The page checks the title in the browser first (F3). A valid title is sent through the web app's own server
   (server action or route handler) as `POST /tasks` with `{title, due_date}`: `due_date` is the picked
   `YYYY-MM-DD`, or `null` when no date is picked. The title is sent exactly as typed (not trimmed). (AC-001.3)
4. While the request runs (at most 5 s), "Add task" cannot be pressed again, so a double press never creates two
   tasks; the status line reads "Saving…". (AC-001.3, AC-001.7)
5. On 201, the returned task is appended as the last item of the list without a page reload; if the list showed
   "No tasks yet", that text is replaced by a list holding the new task. Both fields are emptied, the status line
   reads "Task added.", and focus returns to "Title" for the next task. (AC-001.3)
6. On any other outcome see F3 (422 naming `title`) or F4 (everything else).

### F3 — Title rejected

1. The person presses "Add task" with a title that is empty, whitespace only, or longer than 200 characters.
   (AC-001.4)
2. No request is sent. "Title must be 1 to 200 characters" appears directly below the "Title" field, the title and
   due date stay exactly as entered, and focus moves to "Title". (AC-001.4)
3. If the browser check passes but the API answers 422 with a `detail[].loc` ending in `title`, the same message
   appears at the same place, the values stay, and focus moves to "Title". The API's own `msg` text is never shown.
   (AC-001.5)
4. The person corrects the title and presses "Add task" again; on the next press the field message is cleared
   before the new check runs. (AC-001.3, AC-001.4)

### F4 — Save failed

1. The person presses "Add task" with a valid title, and `POST /tasks` is unreachable, slower than 5 s, or answers
   anything other than 201 or a 422 naming `title` (503, another 422, another status, a body that is not JSON).
   (AC-001.7)
2. "The task could not be saved. Please try again." appears in the form, above the "Add task" button; the title and
   due date stay as entered; the list is unchanged; the request is not retried automatically. (AC-001.7)
3. The person presses "Add task" again to retry; the form message is cleared on that press. (AC-001.3, AC-001.7)

## Screens

### S1 — Task board (route `/`, `app/page.tsx`)

Purpose: see every task and add a new one, on one page. (AC-001.1 to AC-001.7)

Page metadata title: "Tasks" (renders as "Tasks · taskboard53-web" through the layout's title template).

Elements, in reading and tab order inside `<main id="main-content">`:

1. `h1` "Tasks".
2. Section "Add a task" (`<section aria-labelledby>`, `h2` "Add a task"), holding the form (`noValidate`):
   1. Label "Title", then a single-line text input (name `title`). No `required` and no `maxLength` attribute:
      the browser must not block or cut the input, so that the spec's own message is shown (AC-001.4).
   2. Field message slot below the input: "Title must be 1 to 200 characters" when the title is rejected
      (AC-001.4, AC-001.5).
   3. Label "Due date (optional)", then a date input (`type="date"`, name `due_date`), empty by default (AC-001.3).
   4. Form message slot: "The task could not be saved. Please try again." (AC-001.7).
   5. Button "Add task" (`type="submit"`, `.btn .btn-primary`), its label never changes (AC-001.3).
   6. Status line (polite live region): "Saving…" while pending, "Task added." after a 201, empty otherwise
      (AC-001.3).
3. Section "All tasks" (`<section aria-labelledby>`, `h2` "All tasks"), holding exactly one of (AC-001.1,
   AC-001.2, AC-001.6):
   - an ordered list (`<ol>`), one `<li>` per task in API order; each item shows the title (as returned, never
     trimmed or altered) and, on its own line or right-aligned, the due date in a `<time dateTime="YYYY-MM-DD">`
     showing `YYYY-MM-DD`, or the muted text "No due date";
   - the text "No tasks yet";
   - the text "Tasks could not be loaded. Please try again later."

```
+--------------------------------------------------------------+
| [T] taskboard53-web                  Health  Ready  Metrics  |  SiteHeader (unchanged)
+--------------------------------------------------------------+
| Tasks                                                    (h1)|
|                                                              |
| Add a task                                               (h2)|
| +----------------------------------------------------------+ |
| | Title                                                    | |
| | [______________________________________________]         | |
| | ! Title must be 1 to 200 characters      (when rejected) | |
| | Due date (optional)                                      | |
| | [ yyyy-mm-dd  v ]                                        | |
| | ! The task could not be saved. Please try again. (fail)  | |
| | [ Add task ]   Saving… / Task added.                     | |
| +----------------------------------------------------------+ |
|                                                              |
| All tasks                                                (h2)|
| +----------------------------------------------------------+ |
| | 1  Buy milk                               2026-01-05     | |
| | 2  Call the plumber                       No due date    | |
| | 3  <newest task, appended here>           2026-02-01     | |
| +----------------------------------------------------------+ |
+--------------------------------------------------------------+
| SiteFooter (unchanged)                                       |
+--------------------------------------------------------------+
```

The form comes before the list so that it is reachable at once however long the list is; the list keeps the API's
order (newest last) as the criteria require.

Reuses: root layout (`app/layout.tsx`: skip link, `SiteHeader`, `SiteFooter`, `HydrationMarker`), the
`.section`, `.section-head`, `.section-title`, `.btn`, `.btn-primary`, `.card` (as the form and list surface,
without its hover lift) classes and the design tokens in `app/globals.css`. New styles are needed only for the field
layout, the field and form messages and the list rows, built from the existing tokens. The starter-only
`FeatureCard` and icons are no longer used on this page.

Split: the page and the list's initial render are a Server Component (server-side fetch); the form and the list that
grows after a 201 form one small client component, which receives the initial tasks (or the load state) as props.

## States

S1 has two independent areas, the list area and the form. Every message below is the exact text the person reads.

### List area ("All tasks")

| State | What the person sees | Criteria |
|---|---|---|
| Loading | No client loading indicator: the server renders the page only after `GET /tasks` answers or times out (at most 5 s), so the page arrives with one of the states below. | AC-001.6 |
| Success | The ordered list of tasks: title, and `YYYY-MM-DD` or "No due date". | AC-001.1 |
| Empty | "No tasks yet" (muted text inside the section, in place of the list). | AC-001.2 |
| Error | "Tasks could not be loaded. Please try again later." in place of the list; no list and no "No tasks yet". The page answers HTTP 200 and the form below works. The API's `detail` is never shown. | AC-001.6 |
| After a 201 | The new task is the last list item; "No tasks yet" turns into a one-item list. In the Error state the load message stays (a one-item list would wrongly suggest there are no other tasks); "Task added." in the status line confirms the save. | AC-001.3 |

### Form ("Add a task")

| State | What the person sees | Criteria |
|---|---|---|
| Empty (initial) | Empty "Title", empty "Due date (optional)", button "Add task", no messages. | AC-001.3 |
| Loading (pending) | Values stay; "Add task" is not pressable (`aria-disabled="true"`, a second press is ignored); status line "Saving…". | AC-001.3, AC-001.7 |
| Success (201) | Both fields emptied; status line "Task added."; no field or form message. | AC-001.3 |
| Error, title rejected (browser check or 422 naming `title`) | "Title must be 1 to 200 characters" below "Title"; title and due date as entered; no request sent when the browser check fails. | AC-001.4, AC-001.5 |
| Error, save failed | "The task could not be saved. Please try again." above "Add task"; title and due date as entered; list unchanged. | AC-001.7 |

Only one message kind shows at a time: each press of "Add task" clears the previous field message, form message
and status line first.

## Accessibility

- **Headings:** one `h1` "Tasks"; `h2` "Add a task" and `h2` "All tasks", each labelling its `<section>`. No levels
  skipped.
- **Landmarks:** the page's own `<main id="main-content">` (the skip link targets it); header and footer from the
  layout unchanged.
- **Keyboard order:** skip link, header brand and nav links, then "Title", "Due date (optional)", "Add task". List
  items are not focusable (they have no actions). Enter in either field submits the form.
- **Labels:** each input has a visible `<label for>`: "Title" and "Due date (optional)". The button's accessible
  name is always "Add task". The list is an `<ol>` named by its heading (`aria-labelledby` the "All tasks" `h2`).
  Due dates use `<time dateTime>`.
- **Field error:** when the title is rejected, the "Title" input gets `aria-invalid="true"` and
  `aria-describedby` pointing at the message element; both are removed on the next press of "Add task".
- **Focus after each action:**
  - title rejected (browser check or 422): focus moves to "Title"; its description reads the message;
  - save failed: focus stays on "Add task"; the form message is in a `role="alert"` element, so it is announced;
  - 201: focus moves to the emptied "Title", ready for the next task; "Task added." is announced through the
    status line (`role="status"`, `aria-live="polite"`);
  - page load error: no focus change; the message is plain text in the "All tasks" section.
- **Colour-independent messages:** every state is said in words; the field and form messages carry a leading
  "!" mark (`aria-hidden="true"`) and text, never colour alone. Error text uses the body text colour or a
  sufficiently contrasting one in both light and dark themes (WCAG AA, 4.5:1); "No due date" may be muted
  (`--muted`, which meets AA on `--surface`).
- **Pending:** "Add task" uses `aria-disabled` rather than `disabled` while pending, so focus is not lost from the
  button.
- **Motion:** no new animation; the existing `prefers-reduced-motion` rules apply.
