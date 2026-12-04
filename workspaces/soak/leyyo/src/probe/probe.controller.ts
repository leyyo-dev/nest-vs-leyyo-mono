import { NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { MemoryDto, type Memory } from './memory.dto.ts';

/** What the measurement reads of the process while the load runs. */
@Controller({ path: '/probe' })
@Public()
export class ProbeController {
  /** The memory of the process now; no collection is forced. */
  @Get('/memory')
  @NoInput()
  @Output(MemoryDto)
  memory(): Memory {
    const { rss, heapUsed, heapTotal, external, arrayBuffers } = process.memoryUsage();
    return { rss, heapUsed, heapTotal, external, arrayBuffers };
  }

  /**
   * The memory after a collection, when Node.js runs with `--expose-gc`, as the suite starts it:
   * what the process really holds. The measurement never calls it.
   */
  @Get('/collected')
  @NoInput()
  @Output(MemoryDto)
  collected(): Memory {
    (globalThis as { gc?: () => void }).gc?.();
    return this.memory();
  }
}
