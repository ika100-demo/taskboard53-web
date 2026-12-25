import type { Metadata } from "next";

import { createTask } from "@/app/actions";
import { listTasks } from "@/lib/tasks/api";

import { TaskBoard } from "./_components/task-board";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Tasks" };

export default async function HomePage() {
  return (
    <main id="main-content">
      <h1>Tasks</h1>
      <TaskBoard initial={await listTasks()} createTask={createTask} />
    </main>
  );
}
