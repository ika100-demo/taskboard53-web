import { describe, expect, it } from "vitest";

import {
  EMPTY_MESSAGE,
  LOAD_ERROR_MESSAGE,
  NO_DUE_DATE,
  SAVE_ERROR_MESSAGE,
  TITLE_MAX,
  TITLE_MESSAGE,
  validateTitle,
} from "@/lib/tasks/validation";

describe("task texts", () => {
  it("AC-001.4 uses the exact user-facing texts", () => {
    expect(TITLE_MESSAGE).toBe("Title must be 1 to 200 characters");
    expect(TITLE_MAX).toBe(200);
  });

  it("AC-001.7 uses the exact save error text", () => {
    expect(SAVE_ERROR_MESSAGE).toBe("The task could not be saved. Please try again.");
  });

  it("AC-001.6 uses the exact load error text", () => {
    expect(LOAD_ERROR_MESSAGE).toBe("Tasks could not be loaded. Please try again later.");
  });

  it("AC-001.2 uses the exact empty text", () => {
    expect(EMPTY_MESSAGE).toBe("No tasks yet");
  });

  it("AC-001.1 uses the exact no-due-date text", () => {
    expect(NO_DUE_DATE).toBe("No due date");
  });
});

describe("validateTitle", () => {
  it("AC-001.4 rejects empty, whitespace only and non-string titles", () => {
    expect(validateTitle("")).toBe(TITLE_MESSAGE);
    expect(validateTitle("   \t\n")).toBe(TITLE_MESSAGE);
    expect(validateTitle(undefined)).toBe(TITLE_MESSAGE);
    expect(validateTitle(null)).toBe(TITLE_MESSAGE);
    expect(validateTitle(42)).toBe(TITLE_MESSAGE);
  });

  it("AC-001.4 rejects a title longer than 200 characters", () => {
    expect(validateTitle("x".repeat(201))).toBe(TITLE_MESSAGE);
  });

  it("AC-001.3 accepts 1 and 200 characters, and does not trim", () => {
    expect(validateTitle("x")).toBeNull();
    expect(validateTitle("x".repeat(200))).toBeNull();
    expect(validateTitle("  padded  ")).toBeNull();
  });

  it("AC-001.4 counts Unicode code points, not UTF-16 units", () => {
    expect(validateTitle("😀".repeat(200))).toBeNull();
    expect(validateTitle("😀".repeat(201))).toBe(TITLE_MESSAGE);
  });
});
