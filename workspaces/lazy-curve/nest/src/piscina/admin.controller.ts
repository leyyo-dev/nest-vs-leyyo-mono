import { Controller, Get } from '@nestjs/common';
import { Piscina } from 'piscina';

/**
 * The pool of the admin task. No thread at start and none kept when idle (`minThreads: 0`, the
 * default `idleTimeout` ends an idle thread at once), so a rare call gives its memory back; the
 * defaults would keep `os.availableParallelism()` threads, each with ExcelJS, from the start.
 */
const pool = new Piscina({
  filename: new URL('../workers/admin.task.js', import.meta.url).href,
  minThreads: 0,
  maxThreads: 1,
});

/** `GET /admin`: the admin area (exceljs), run in a Piscina worker. */
@Controller('admin')
export class AdminController {
  /** Runs the task in the pool's worker. */
  @Get()
  bikes(): Promise<string> {
    return pool.run(undefined) as Promise<string>;
  }
}
