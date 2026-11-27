import type { INestApplication } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';

/** A message of the measuring command: run a job as its scheduled run of `at` (ISO). */
interface DueMessage {
  readonly due: string;
  readonly at: string;
}

const isDue = (message: unknown): message is DueMessage =>
  typeof message === 'object' && message !== null && 'due' in message && 'at' in message;

/**
 * The compressed clock of the measuring command (`../commands/curve.cjs`). Started only under a
 * parent with an IPC channel; it stops the real timers of the jobs, then runs the job a message
 * names with `fireOnTick` (the jobs set `waitForCompletion`, so it waits for the run) and answers
 * the time the run took inside the process.
 */
class JobClock {
  /** Stops the real timers and listens for the messages of the parent. */
  start(app: INestApplication): void {
    if (process.send === undefined) return;
    const registry = app.get(SchedulerRegistry);
    for (const job of registry.getCronJobs().values()) void job.stop();
    process.on('message', (message: unknown) => {
      if (!isDue(message)) return;
      const started = performance.now();
      registry
        .getCronJob(message.due)
        .fireOnTick()
        .then(
          () =>
            process.send?.({ due: message.due, ms: performance.now() - started, status: 'done' }),
          (e: unknown) => process.send?.({ due: message.due, status: 'failed', error: String(e) }),
        );
    });
  }
}

/** The clock of this process. */
export const jobClock = new JobClock();
