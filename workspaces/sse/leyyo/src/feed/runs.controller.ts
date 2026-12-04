import { Inject, Input, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FeedRuns, type Run } from './feed-runs.ts';
import { RunDto } from './run.dto.ts';
import { RunPathDto } from './run-path.dto.ts';

/** How far the producer of a reader came; the scenarios read it while the reader waits. */
@Controller({ path: '/runs' })
@Public()
export class RunsController {
  @Inject(FeedRuns)
  private accessor _runs!: FeedRuns;

  /** The events made for a run and whether its producer was stopped. */
  @Get('/:run')
  @Input(RunPathDto)
  @Output(RunDto)
  read(input: RunPathDto): Run {
    return this._runs.read(input.run);
  }
}
