import { Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { WorkerRunner } from '../workers/worker-runner.ts';

/**
 * Every Monday at 03:00: the export of the bikes, in a `worker_threads` worker per run that
 * imports the admin service (and exceljs) and is terminated after it.
 */
@Injectable()
export class WeeklyExportJob {
  constructor(private readonly workers: WorkerRunner) {}

  /** Starts the worker and waits for its answer. */
  @Cron('0 3 * * 1', { name: 'weekly-export', waitForCompletion: true })
  async export(): Promise<void> {
    await this.workers.run(new URL('../workers/admin.worker.js', import.meta.url), undefined);
  }
}
