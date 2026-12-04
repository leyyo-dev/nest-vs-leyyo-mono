import { Controller, Get, Param } from '@nestjs/common';
import { FeedRunsService, type Run } from './feed-runs.service.ts';

/** How far the producer of a reader came; the scenarios read it while the reader waits. */
@Controller('runs')
export class RunsController {
  constructor(private readonly runs: FeedRunsService) {}

  /** The events made for a run and whether its producer was stopped. */
  @Get(':run')
  read(@Param('run') run: string): Run {
    return this.runs.read(run);
  }
}
