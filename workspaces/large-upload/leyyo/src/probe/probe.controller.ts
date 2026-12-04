import { Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { MemoryDto, type Memory } from './memory.dto.ts';

/** What the scenarios read of the process while an upload runs. */
@Controller({ path: '/probe' })
@Public()
export class ProbeController {
  /**
   * The memory of the process now and the processor time it used so far: after a collection when
   * Node.js runs with `--expose-gc`, as the suite starts it, so buffers nobody holds are not
   * counted; as it is otherwise, as the measurement command reads it.
   */
  @Get('/memory')
  @Output(MemoryDto)
  memory(): Memory {
    (globalThis as { gc?: () => void }).gc?.();
    const { rss, heapUsed, arrayBuffers } = process.memoryUsage();
    const { user, system } = process.cpuUsage();
    return { rss, heapUsed, arrayBuffers, cpuMs: Math.round((user + system) / 1000) };
  }
}
