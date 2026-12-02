import { Controller, Get } from '@nestjs/common';
import { WorkerRunner } from '../workers/worker-runner.ts';

/** `GET /reports`: the reports area (pdfkit), run in a `worker_threads` worker per call. */
@Controller('reports')
export class ReportsController {
  constructor(private readonly workers: WorkerRunner) {}

  /** Starts a worker that imports the service, runs it once and is terminated. */
  @Get()
  monthly(): Promise<string> {
    return this.workers.run(new URL('../workers/reports.worker.js', import.meta.url), '2026-11');
  }
}
