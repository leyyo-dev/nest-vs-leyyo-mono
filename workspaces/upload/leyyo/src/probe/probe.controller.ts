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
   * The bytes the process holds in buffers now: after a collection when Node.js runs with
   * `--expose-gc`, as the suite starts it, so buffers nobody holds are not counted.
   */
  @Get('/memory')
  @Output(MemoryDto)
  memory(): Memory {
    (globalThis as { gc?: () => void }).gc?.();
    return { arrayBuffers: process.memoryUsage().arrayBuffers };
  }
}
