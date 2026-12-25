export const TITLE_MESSAGE = "Title must be 1 to 200 characters";
export const SAVE_ERROR_MESSAGE = "The task could not be saved. Please try again.";
export const LOAD_ERROR_MESSAGE = "Tasks could not be loaded. Please try again later.";
export const EMPTY_MESSAGE = "No tasks yet";
export const NO_DUE_DATE = "No due date";
export const TITLE_MAX = 200;

/** TITLE_MESSAGE when title is not a string, empty, whitespace only, or longer than 200 code points; else null. */
export function validateTitle(title: unknown): string | null {
  if (typeof title !== "string" || title.trim() === "" || [...title].length > TITLE_MAX) {
    return TITLE_MESSAGE;
  }
  return null;
}
