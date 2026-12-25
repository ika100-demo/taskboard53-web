import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { TaskBoard } from "@/app/_components/task-board";
import type { CreateTaskResult, NewTask, Task, TaskListResult } from "@/lib/tasks/types";

const milk: Task = { id: "1", title: "Buy milk", due_date: "2026-01-05" };
const call: Task = { id: "2", title: "Call the plumber", due_date: null };

type Create = (input: NewTask) => Promise<CreateTaskResult>;

function setup(initial: TaskListResult, createTask: Create = vi.fn<Create>()) {
  render(<TaskBoard initial={initial} createTask={createTask} />);
  return {
    createTask,
    title: screen.getByLabelText("Title") as HTMLInputElement,
    due: screen.getByLabelText("Due date (optional)") as HTMLInputElement,
    submit: () => fireEvent.click(screen.getByRole("button", { name: "Add task" })),
  };
}

function allTasks() {
  return screen.getByRole("region", { name: "All tasks" });
}

describe("TaskBoard list", () => {
  it("AC-001.1 lists every task in the given order with its due date or No due date", () => {
    setup({ ok: true, tasks: [milk, call] });
    const items = within(screen.getByRole("list", { name: "All tasks" })).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("Buy milk");
    expect(items[0]).toHaveTextContent("2026-01-05");
    expect(items[0].querySelector("time")).toHaveAttribute("datetime", "2026-01-05");
    expect(items[1]).toHaveTextContent("Call the plumber");
    expect(items[1]).toHaveTextContent("No due date");
  });

  it("AC-001.2 shows No tasks yet for an empty list", () => {
    setup({ ok: true, tasks: [] });
    expect(within(allTasks()).getByText("No tasks yet")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "All tasks" })).not.toBeInTheDocument();
  });

  it("AC-001.6 shows the load error in place of the list and keeps the form", () => {
    setup({ ok: false });
    expect(within(allTasks()).getByText("Tasks could not be loaded. Please try again later.")).toBeInTheDocument();
    expect(screen.queryByText("No tasks yet")).not.toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "All tasks" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add task" })).toBeInTheDocument();
  });
});

describe("TaskBoard create", () => {
  it("AC-001.3 sends {title, due_date}, appends the task, empties the form and focuses the title", async () => {
    const created: Task = { id: "3", title: "Write tests", due_date: "2026-02-01" };
    const createTask = vi.fn<Create>().mockResolvedValue({ ok: true, task: created });
    const f = setup({ ok: true, tasks: [milk, call] }, createTask);

    fireEvent.change(f.title, { target: { value: "Write tests" } });
    fireEvent.change(f.due, { target: { value: "2026-02-01" } });
    f.submit();

    expect(await screen.findByText("Task added.")).toBeInTheDocument();
    expect(createTask).toHaveBeenCalledTimes(1);
    expect(createTask).toHaveBeenCalledWith({ title: "Write tests", due_date: "2026-02-01" });
    const items = within(screen.getByRole("list", { name: "All tasks" })).getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(items[2]).toHaveTextContent("Write tests");
    expect(items[2]).toHaveTextContent("2026-02-01");
    expect(f.title.value).toBe("");
    expect(f.due.value).toBe("");
    await waitFor(() => expect(f.title).toHaveFocus());
  });

  it("AC-001.3 sends due_date null when no date is picked and replaces No tasks yet", async () => {
    const created: Task = { id: "1", title: "First", due_date: null };
    const createTask = vi.fn<Create>().mockResolvedValue({ ok: true, task: created });
    const f = setup({ ok: true, tasks: [] }, createTask);

    fireEvent.change(f.title, { target: { value: "First" } });
    f.submit();

    await screen.findByText("Task added.");
    expect(createTask).toHaveBeenCalledWith({ title: "First", due_date: null });
    expect(screen.queryByText("No tasks yet")).not.toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "All tasks" })).getAllByRole("listitem")).toHaveLength(1);
  });

  it("AC-001.3 sends the title as typed, not trimmed", async () => {
    const createTask = vi.fn<Create>().mockResolvedValue({ ok: true, task: { id: "9", title: " a ", due_date: null } });
    const f = setup({ ok: true, tasks: [] }, createTask);
    fireEvent.change(f.title, { target: { value: " a " } });
    f.submit();
    await screen.findByText("Task added.");
    expect(createTask).toHaveBeenCalledWith({ title: " a ", due_date: null });
  });

  it("AC-001.3 ignores a second press while saving", async () => {
    let resolve!: (r: CreateTaskResult) => void;
    const createTask = vi.fn<Create>().mockReturnValue(new Promise((r) => (resolve = r)));
    const f = setup({ ok: true, tasks: [] }, createTask);
    fireEvent.change(f.title, { target: { value: "Once" } });
    f.submit();
    expect(await screen.findByText("Saving…")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add task" })).toHaveAttribute("aria-disabled", "true");
    f.submit();
    expect(createTask).toHaveBeenCalledTimes(1);
    resolve({ ok: true, task: { id: "1", title: "Once", due_date: null } });
    await screen.findByText("Task added.");
  });

  it("AC-001.3 keeps the load message after a 201 in the load-error state", async () => {
    const createTask = vi.fn<Create>().mockResolvedValue({ ok: true, task: milk });
    const f = setup({ ok: false }, createTask);
    fireEvent.change(f.title, { target: { value: "Buy milk" } });
    f.submit();
    await screen.findByText("Task added.");
    expect(screen.getByText("Tasks could not be loaded. Please try again later.")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "All tasks" })).not.toBeInTheDocument();
  });
});

describe("TaskBoard title validation", () => {
  it.each([
    ["empty", ""],
    ["whitespace only", "   "],
    ["longer than 200 characters", "x".repeat(201)],
  ])("AC-001.4 rejects a title that is %s without calling createTask", async (_name, value) => {
    const f = setup({ ok: true, tasks: [milk] });
    fireEvent.change(f.title, { target: { value } });
    fireEvent.change(f.due, { target: { value: "2026-03-04" } });
    f.submit();

    const message = await screen.findByText("Title must be 1 to 200 characters");
    expect(message).toHaveAttribute("id", "task-title-error");
    expect(f.title).toHaveAttribute("aria-invalid", "true");
    expect(f.title).toHaveAttribute("aria-describedby", "task-title-error");
    expect(f.title.value).toBe(value);
    expect(f.due.value).toBe("2026-03-04");
    await waitFor(() => expect(f.title).toHaveFocus());
    expect(f.createTask).not.toHaveBeenCalled();
  });

  it("AC-001.4 clears the field message on the next press", async () => {
    const createTask = vi.fn<Create>().mockResolvedValue({ ok: true, task: milk });
    const f = setup({ ok: true, tasks: [] }, createTask);
    f.submit();
    await screen.findByText("Title must be 1 to 200 characters");
    fireEvent.change(f.title, { target: { value: "Buy milk" } });
    f.submit();
    await screen.findByText("Task added.");
    expect(screen.queryByText("Title must be 1 to 200 characters")).not.toBeInTheDocument();
    expect(f.title).not.toHaveAttribute("aria-invalid", "true");
  });

  it("AC-001.5 shows the title message when createTask answers with the title error and keeps the values", async () => {
    const createTask = vi.fn<Create>().mockResolvedValue({ ok: false, error: "title" });
    const f = setup({ ok: true, tasks: [milk] }, createTask);
    fireEvent.change(f.title, { target: { value: "Server says no" } });
    fireEvent.change(f.due, { target: { value: "2026-03-04" } });
    f.submit();

    expect(await screen.findByText("Title must be 1 to 200 characters")).toBeInTheDocument();
    expect(f.title.value).toBe("Server says no");
    expect(f.due.value).toBe("2026-03-04");
    expect(within(screen.getByRole("list", { name: "All tasks" })).getAllByRole("listitem")).toHaveLength(1);
  });
});

describe("TaskBoard save failure", () => {
  it("AC-001.7 shows the save error in an alert and keeps the values and the list", async () => {
    const createTask = vi.fn<Create>().mockResolvedValue({ ok: false, error: "save" });
    const f = setup({ ok: true, tasks: [milk] }, createTask);
    fireEvent.change(f.title, { target: { value: "Keep me" } });
    fireEvent.change(f.due, { target: { value: "2026-03-04" } });
    f.submit();

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("The task could not be saved. Please try again.");
    expect(f.title.value).toBe("Keep me");
    expect(f.due.value).toBe("2026-03-04");
    expect(within(screen.getByRole("list", { name: "All tasks" })).getAllByRole("listitem")).toHaveLength(1);
    expect(screen.queryByText("Title must be 1 to 200 characters")).not.toBeInTheDocument();
  });

  it("AC-001.7 treats a rejected createTask like a save failure and clears the message on retry", async () => {
    const createTask = vi
      .fn<Create>()
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValueOnce({ ok: true, task: milk });
    const f = setup({ ok: true, tasks: [] }, createTask);
    fireEvent.change(f.title, { target: { value: "Buy milk" } });
    f.submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("The task could not be saved. Please try again.");
    f.submit();
    await screen.findByText("Task added.");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(createTask).toHaveBeenCalledTimes(2);
  });
});
