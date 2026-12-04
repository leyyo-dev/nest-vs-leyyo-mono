import { Module } from '@nestjs/common';
import { FeedController } from './feed/feed.controller.ts';
import { FeedRunsService } from './feed/feed-runs.service.ts';
import { RunsController } from './feed/runs.controller.ts';
import { TickerController } from './feed/ticker.controller.ts';
import { TickerService } from './feed/ticker.service.ts';
import { ProbeController } from './probe/probe.controller.ts';

/** The stock feed, its ticker and what the scenarios read of the process. */
@Module({
  controllers: [FeedController, TickerController, RunsController, ProbeController],
  providers: [FeedRunsService, TickerService],
})
export class AppModule {}
