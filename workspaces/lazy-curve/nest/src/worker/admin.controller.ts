import { Controller, Get } from '@nestjs/common';
import { WorkerRunner } from '../workers/worker-runner.ts';

/** `GET /admin`: the admin area (exceljs), run in a `worker_threads` worker per call. */
@Controller('admin')
export class AdminController {
  constructor(private readonly workers: WorkerRunner) {}

  /** Starts a worker that imports the service, runs it once and is terminated. */
  @Get()
  bikes(): Promise<string> {
    return this.workers.run(new URL('../workers/admin.worker.js', import.meta.url), undefined);
  }
}
