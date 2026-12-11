import type { AnyClass } from '@leyyo/core';
import { scheduler } from '@leyyo/scheduler';

/** A message of the measuring command: run a job as its scheduled run of `at` (ISO). */
interface DueMessage {
  readonly due: string;
  readonly at: string;
}

const isDue = (message: unknown): message is DueMessage =>
  typeof message === 'object' && message !== null && 'due' in message && 'at' in message;

/**
 * The compressed clock of the measuring command (`../commands/curve.cjs`). Started only under a
 * parent with an IPC channel; it runs the job a message names with `scheduler.runDue` and answers
 * the time the run took inside the process.
 */
class JobClock {
  /** Listens for the messages of the parent; `jobs` maps a job's name to its class or FQN. */
  start(jobs: Readonly<Record<string, AnyClass | string>>): void {
    if (process.send === undefined) return;
    process.on('message', (message: unknown) => {
      if (!isDue(message)) return;
      const job = jobs[message.due];
      if (job === undefined) return;
      const started = performance.now();
      scheduler.runDue(job, new Date(message.at)).then(
        (record) =>
          process.send?.({
            due: message.due,
            ms: performance.now() - started,
            status: record?.status,
          }),
        (e: unknown) => process.send?.({ due: message.due, status: 'failed', error: String(e) }),
      );
    });
  }
}

/** The clock of this process. */
export const jobClock = new JobClock();

/** Why the jobs entries keep their runs in memory although they are measured as production. */
export const MEMORY_REASON =
  'a single measured process: a shared store would add its driver to the packages it holds';
