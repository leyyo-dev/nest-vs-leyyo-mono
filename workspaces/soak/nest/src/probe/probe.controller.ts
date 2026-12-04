import { Controller, Get } from '@nestjs/common';

/** The memory of the process as Node.js reports it, in bytes. */
interface Memory {
  readonly rss: number;
  readonly heapUsed: number;
  readonly heapTotal: number;
  readonly external: number;
  readonly arrayBuffers: number;
}

/** What the measurement reads of the process while the load runs. */
@Controller('probe')
export class ProbeController {
  /** The memory of the process now; no collection is forced. */
  @Get('memory')
  memory(): Memory {
    const { rss, heapUsed, heapTotal, external, arrayBuffers } = process.memoryUsage();
    return { rss, heapUsed, heapTotal, external, arrayBuffers };
  }

  /**
   * The memory after a collection, when Node.js runs with `--expose-gc`, as the suite starts it:
   * what the process really holds. The measurement never calls it.
   */
  @Get('collected')
  collected(): Memory {
    (globalThis as { gc?: () => void }).gc?.();
    return this.memory();
  }
}
