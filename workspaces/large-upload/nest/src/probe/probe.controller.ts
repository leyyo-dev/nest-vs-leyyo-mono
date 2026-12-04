import { Controller, Get } from '@nestjs/common';

/** What the scenarios read of the process while an upload runs. */
@Controller('probe')
export class ProbeController {
  /**
   * The memory of the process now and the processor time it used so far: after a collection when
   * Node.js runs with `--expose-gc`, as the suite starts it, so buffers nobody holds are not
   * counted; as it is otherwise, as the measurement command reads it.
   */
  @Get('memory')
  memory(): { rss: number; heapUsed: number; arrayBuffers: number; cpuMs: number } {
    (globalThis as { gc?: () => void }).gc?.();
    const { rss, heapUsed, arrayBuffers } = process.memoryUsage();
    const { user, system } = process.cpuUsage();
    return { rss, heapUsed, arrayBuffers, cpuMs: Math.round((user + system) / 1000) };
  }
}
