"use server";

import { postTask } from "@/lib/tasks/api";
import type { CreateTaskResult, NewTask } from "@/lib/tasks/types";
import { validateTitle } from "@/lib/tasks/validation";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export async function createTask(input: NewTask): Promise<CreateTaskResult> {
  try {
    if (validateTitle(input?.title) !== null) return { ok: false, error: "title" };
    const due: unknown = input.due_date;
    let due_date: string | null;
    if (due === "" || due === undefined || due === null) {
      due_date = null;
    } else if (typeof due === "string" && DATE_PATTERN.test(due)) {
      due_date = due;
    } else {
      return { ok: false, error: "save" };
    }
    return await postTask({ title: input.title, due_date });
  } catch {
    return { ok: false, error: "save" };
  }
}
