// Project-owned: wires the contract check (tests/contract.test.ts) to the task form (spec 110).
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createElement } from "react";
import { expect } from "vitest";

import { TaskBoard } from "@/app/_components/task-board";
import type { ContractAdapter } from "@/lib/contract/engine";
import { mapCreateResponse } from "@/lib/tasks/api";
import { validateTitle } from "@/lib/tasks/validation";

export const adapter: ContractAdapter = {
  base: () => ({ title: "x", due_date: null }),
  validate: (_endpoint, body) => {
    const message = validateTitle(body.title);
    const errors: Record<string, string> = {};
    if (message) errors.title = message;
    return errors;
  },
  showResponse: async (_endpoint, response) => {
    const { unmount } = render(
      createElement(TaskBoard, {
        initial: { ok: true, tasks: [] },
        createTask: async () => mapCreateResponse(response.status, response.body),
      }),
    );
    try {
      fireEvent.change(screen.getByLabelText("Title"), { target: { value: "A valid title" } });
      fireEvent.click(screen.getByRole("button", { name: "Add task" }));
      await screen.findByText("Saving…").catch(() => undefined);
      await waitFor(() => expect(screen.getByRole("status")).not.toHaveTextContent("Saving…"));
      const fieldMessage = document.getElementById("task-title-error");
      const alert = screen.queryByRole("alert");
      const fields: Record<string, string> = {};
      if (fieldMessage) fields.title = fieldMessage.textContent ?? "";
      return {
        fields,
        form: alert?.textContent ?? undefined,
      };
    } finally {
      unmount();
    }
  },
};
