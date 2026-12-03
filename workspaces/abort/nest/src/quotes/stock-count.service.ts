import { Injectable } from '@nestjs/common';

/** How far the step work of a run came. */
export interface Run {
  steps: number;
  isDone: boolean;
}

/** Steps of a count and how long one takes; a step stands in for a query. */
const STEPS = 12;
const STEP_MS = 100;

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** Counts the stock in steps, each a wait, and keeps how far every run came. */
@Injectable()
export class StockCountService {
  private readonly runs = new Map<string, Run>();

  /** Counts in steps; with a signal it stops before the next step once the signal aborted. */
  async count(run: string, signal?: AbortSignal): Promise<number> {
    const record: Run = { steps: 0, isDone: false };
    this.runs.set(run, record);
    for (let step = 0; step < STEPS; step++) {
      signal?.throwIfAborted();
      await sleep(STEP_MS);
      record.steps++;
    }
    record.isDone = true;
    return record.steps;
  }

  /** How far a run came; a run nobody started has no steps. */
  read(run: string): Run {
    return this.runs.get(run) ?? { steps: 0, isDone: false };
  }
}
