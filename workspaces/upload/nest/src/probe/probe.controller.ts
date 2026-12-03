import { Controller, Get } from '@nestjs/common';

/** What the scenarios read of the process while an upload runs. */
@Controller('probe')
export class ProbeController {
  /**
   * The bytes the process holds in buffers now: after a collection when Node.js runs with
   * `--expose-gc`, as the suite starts it, so buffers nobody holds are not counted.
   */
  @Get('memory')
  memory(): { arrayBuffers: number } {
    (globalThis as { gc?: () => void }).gc?.();
    return { arrayBuffers: process.memoryUsage().arrayBuffers };
  }
}
