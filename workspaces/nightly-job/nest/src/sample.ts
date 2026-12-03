/** What the scenario suite sets for a run (`SAMPLE_*`, and the two names only this application has); the defaults are the production values. */
export const SAMPLE = {
  /** `SAMPLE_PATTERN`: when the report runs; the suite moves it to a time a few seconds ahead. */
  pattern: process.env['SAMPLE_PATTERN'] ?? '0 2 * * *',
  /** `SAMPLE_TABLE`: the table the report writes a row per run into. */
  table: process.env['SAMPLE_TABLE'] ?? 'nightly_job_runs',
  /** `CLAIMS_TABLE`: the table of the lock written by hand. */
  claims: process.env['CLAIMS_TABLE'] ?? 'nightly_job_claims',
  /** `BOSS_SCHEMA`: the schema of pg-boss. */
  boss: process.env['BOSS_SCHEMA'] ?? 'nightly_job_boss',
  /** `SAMPLE_WORK_MS`: how long a run takes. */
  workMs: Number(process.env['SAMPLE_WORK_MS'] ?? 0),
  /** `SAMPLE_FAIL`: `yes` makes every run fail, as a report whose mail server is down. */
  shouldFail: process.env['SAMPLE_FAIL'] === 'yes',
} as const;
