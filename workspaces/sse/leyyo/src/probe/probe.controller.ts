import { Inject, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FeedRuns } from '../feed/feed-runs.ts';
import { MemoryDto, type Memory } from './memory.dto.ts';

/** What the scenarios read of the process while readers are connected. */
@Controller({ path: '/probe' })
@Public()
export class ProbeController {
  @Inject(FeedRuns)
  private accessor _runs!: FeedRuns;

  /**
   * What the process holds now: after a collection when Node.js runs with `--expose-gc`, as the
   * suite starts it, so what nobody holds is not counted.
   */
  @Get('/memory')
  @Output(MemoryDto)
  memory(): Memory {
    (globalThis as { gc?: () => void }).gc?.();
    const usage = process.memoryUsage();
    return {
      held: usage.heapUsed + usage.external,
      rss: usage.rss,
      producers: this._runs.running,
    };
  }
}
