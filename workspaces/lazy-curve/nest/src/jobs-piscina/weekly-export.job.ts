import { Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { Piscina } from 'piscina';

/** The pool of the export: no thread at start and none kept when idle (`minThreads: 0`). */
const pool = new Piscina({
  filename: new URL('../workers/admin.task.js', import.meta.url).href,
  minThreads: 0,
  maxThreads: 1,
});

/** Every Monday at 03:00: the export of the bikes, in a Piscina worker. */
@Injectable()
export class WeeklyExportJob {
  /** Runs the task in the pool and waits for its answer. */
  @Cron('0 3 * * 1', { name: 'weekly-export', waitForCompletion: true })
  async export(): Promise<void> {
    await pool.run(undefined);
  }
}
