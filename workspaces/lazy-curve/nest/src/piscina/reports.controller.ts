import { Controller, Get } from '@nestjs/common';
import { Piscina } from 'piscina';

/**
 * The pool of the reports task. No thread at start and none kept when idle (`minThreads: 0`, the
 * default `idleTimeout` ends an idle thread at once), so a rare call gives its memory back; the
 * defaults would keep `os.availableParallelism()` threads, each with PDFKit, from the start.
 */
const pool = new Piscina({
  filename: new URL('../workers/reports.task.js', import.meta.url).href,
  minThreads: 0,
  maxThreads: 1,
});

/** `GET /reports`: the reports area (pdfkit), run in a Piscina worker. */
@Controller('reports')
export class ReportsController {
  /** Runs the task in the pool's worker. */
  @Get()
  monthly(): Promise<string> {
    return pool.run('2026-11') as Promise<string>;
  }
}
