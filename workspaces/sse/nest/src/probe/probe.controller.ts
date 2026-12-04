import { Controller, Get } from '@nestjs/common';
import { FeedRunsService } from '../feed/feed-runs.service.ts';

/** What the scenarios read of the process while readers are connected. */
@Controller('probe')
export class ProbeController {
  constructor(private readonly runs: FeedRunsService) {}

  /**
   * What the process holds now: after a collection when Node.js runs with `--expose-gc`, as the
   * suite starts it, so what nobody holds is not counted.
   */
  @Get('memory')
  memory(): { held: number; rss: number; producers: number } {
    (globalThis as { gc?: () => void }).gc?.();
    const usage = process.memoryUsage();
    return {
      held: usage.heapUsed + usage.external,
      rss: usage.rss,
      producers: this.runs.running,
    };
  }
}
