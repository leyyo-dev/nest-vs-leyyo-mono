import { Inject, Input, Output } from '@leyyo/core';
import { Get, Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { BurstDto, ProducedDto, type Produced } from './burst.dto.ts';
import { Ticker } from './ticker.ts';

/** The ticker of the shared feed: the scenarios start its bursts and read how far it came. */
@Controller({ path: '/ticker' })
@Public()
export class TickerController {
  @Inject(Ticker)
  private accessor _ticker!: Ticker;

  /** Starts a burst and answers at once. */
  @Post('/bursts')
  @Input(BurstDto)
  @Output(ProducedDto)
  burst(input: BurstDto): Produced {
    this._ticker.burst(input);
    return { produced: this._ticker.produced };
  }

  /** The events the ticker made so far. */
  @Get('/')
  @Output(ProducedDto)
  read(): Produced {
    return { produced: this._ticker.produced };
  }
}
