/** What the work outside the handlers saw as the user. */
export interface WhoReport {
  readonly events: readonly string[];
  readonly jobs: readonly string[];
  readonly timers: readonly string[];
}
