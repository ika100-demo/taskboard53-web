"use client";

import { useRef, useState } from "react";
import type { FormEvent } from "react";

import type { CreateTaskResult, NewTask, Task, TaskListResult } from "@/lib/tasks/types";
import { EMPTY_MESSAGE, LOAD_ERROR_MESSAGE, NO_DUE_DATE, SAVE_ERROR_MESSAGE, TITLE_MESSAGE, validateTitle } from "@/lib/tasks/validation";

export type TaskBoardProps = {
  initial: TaskListResult;
  createTask: (input: NewTask) => Promise<CreateTaskResult>;
};

export function TaskBoard({ initial, createTask }: TaskBoardProps) {
  const [list, setList] = useState<TaskListResult>(initial);
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [titleError, setTitleError] = useState(false);
  const [formError, setFormError] = useState(false);
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);
  const titleRef = useRef<HTMLInputElement>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pendingRef.current) return;
    setTitleError(false);
    setFormError(false);
    setStatus("");

    if (validateTitle(title)) {
      setTitleError(true);
      titleRef.current?.focus();
      return;
    }

    pendingRef.current = true;
    setPending(true);
    setStatus("Saving…");
    let result: CreateTaskResult;
    try {
      result = await createTask({ title, due_date: dueDate || null });
    } catch {
      result = { ok: false, error: "save" };
    }

    if (result.ok) {
      const task: Task = result.task;
      setList((current) => (current.ok ? { ok: true, tasks: [...current.tasks, task] } : current));
      setTitle("");
      setDueDate("");
      setStatus("Task added.");
      titleRef.current?.focus();
    } else if (result.error === "title") {
      setStatus("");
      setTitleError(true);
      titleRef.current?.focus();
    } else {
      setStatus("");
      setFormError(true);
    }
    pendingRef.current = false;
    setPending(false);
  }

  return (
    <>
      <section className="section" aria-labelledby="add-task-title">
        <div className="section-head">
          <h2 id="add-task-title" className="section-title">
            Add a task
          </h2>
        </div>
        <form className="card task-form" noValidate onSubmit={onSubmit}>
          <div className="field">
            <label htmlFor="task-title">Title</label>
            <input
              ref={titleRef}
              id="task-title"
              name="title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-invalid={titleError ? "true" : undefined}
              aria-describedby={titleError ? "task-title-error" : undefined}
            />
            {titleError ? (
              <div className="field-error">
                <span aria-hidden="true">!</span>
                <span id="task-title-error">{TITLE_MESSAGE}</span>
              </div>
            ) : null}
          </div>
          <div className="field">
            <label htmlFor="task-due-date">Due date (optional)</label>
            <input id="task-due-date" name="due_date" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
          {formError ? (
            <div className="form-error">
              <span aria-hidden="true">!</span>
              <span role="alert">{SAVE_ERROR_MESSAGE}</span>
            </div>
          ) : null}
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" aria-disabled={pending ? "true" : undefined}>
              Add task
            </button>
            <p role="status" aria-live="polite" className="task-status">
              {status}
            </p>
          </div>
        </form>
      </section>

      <section className="section" aria-labelledby="all-tasks-title">
        <div className="section-head">
          <h2 id="all-tasks-title" className="section-title">
            All tasks
          </h2>
        </div>
        {!list.ok ? (
          <p>{LOAD_ERROR_MESSAGE}</p>
        ) : list.tasks.length === 0 ? (
          <p className="task-muted">{EMPTY_MESSAGE}</p>
        ) : (
          <ol className="task-list" aria-labelledby="all-tasks-title">
            {list.tasks.map((task) => (
              <li key={task.id}>
                <span>{task.title}</span>
                {task.due_date ? <time dateTime={task.due_date}>{task.due_date}</time> : <span className="task-muted">{NO_DUE_DATE}</span>}
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}
