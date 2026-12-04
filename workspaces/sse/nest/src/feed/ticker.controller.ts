import { Body, Controller, Get, Post } from '@nestjs/common';
import { BurstDto } from './burst.dto.ts';
import { TickerService } from './ticker.service.ts';

/** The ticker of the shared feed: the scenarios start its bursts and read how far it came. */
@Controller('ticker')
export class TickerController {
  constructor(private readonly ticker: TickerService) {}

  /** Starts a burst and answers at once. */
  @Post('bursts')
  burst(@Body() burst: BurstDto): { produced: number } {
    this.ticker.burst(burst);
    return { produced: this.ticker.produced };
  }

  /** The events the ticker made so far. */
  @Get()
  read(): { produced: number } {
    return { produced: this.ticker.produced };
  }
}
