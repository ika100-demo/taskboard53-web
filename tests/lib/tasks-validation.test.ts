import { describe, expect, it } from "vitest";

import { TITLE_MESSAGE, validateTitle } from "@/lib/tasks/validation";

describe("validateTitle", () => {
  it("accepts 1 and 200 characters, untrimmed", () => {
    expect(validateTitle("a")).toBeNull();
    expect(validateTitle("a".repeat(200))).toBeNull();
    expect(validateTitle("  a  ")).toBeNull();
  });

  it("rejects non-strings, empty, whitespace only and over 200 code points", () => {
    for (const bad of [undefined, null, 5, "", "   \t\n", "a".repeat(201)]) {
      expect(validateTitle(bad)).toBe(TITLE_MESSAGE);
    }
  });

  it("counts code points, not UTF-16 units", () => {
    expect(validateTitle("😀".repeat(200))).toBeNull();
    expect(validateTitle("😀".repeat(201))).toBe(TITLE_MESSAGE);
  });
});
