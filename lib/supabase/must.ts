/**
 * AGENTS.md rule 2: a failed query must never look like an empty result.
 * Wrap every Supabase response in this; `.maybeSingle()` with no row has no error
 * and passes through as before.
 */
export function must<T extends { error: { message: string } | null }>(result: T, what: string): T {
  if (result.error) {
    throw new Error(`Supabase query failed (${what}): ${result.error.message}`)
  }
  return result
}
