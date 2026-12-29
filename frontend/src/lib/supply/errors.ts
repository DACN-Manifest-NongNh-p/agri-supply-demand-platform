import type { Problem } from "@/lib/verification/api";

/** The server's field error, for a key or any of its alternatives. */
export function fieldError(problem: Problem | null, ...keys: string[]) {
  if (!problem) return undefined;
  for (const key of keys) if (key && problem.fields[key]) return problem.fields[key];
  return undefined;
}
