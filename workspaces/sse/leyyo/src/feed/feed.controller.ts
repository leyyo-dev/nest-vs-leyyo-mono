import { setTimeout as sleep } from 'node:timers/promises';
import { Inject, Input, Output, type HandlerContext } from '@leyyo/core';
import { EventStream, Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FeedQueryDto } from './feed-query.dto.ts';
import { FeedRuns } from './feed-runs.ts';
import { RunQueryDto } from './run-query.dto.ts';
import { TickDto, type Tick } from './tick.dto.ts';
import { Ticker } from './ticker.ts';

/** The stock feed as server-sent events. */
@Controller({ path: '/feed' })
@Public()
export class FeedController {
  @Inject(FeedRuns)
  private accessor _runs!: FeedRuns;
  @Inject(Ticker)
  private accessor _ticker!: Ticker;

  /**
   * A feed of its own for the reader: `count` events, one every `everyMs`.
   * @yields {Tick} The next event, when the reader has room for it.
   */
  @Get('/ticks')
  @EventStream({ id: 'seq', event: 'tick' })
  @Input(FeedQueryDto)
  @Output(TickDto)
  async *ticks(input: FeedQueryDto, ctx: HandlerContext): AsyncGenerator<Tick> {
    const run = this._runs.open(input.run);
    try {
      for (let seq = 1; seq <= input.count; seq++) {
        await sleep(input.everyMs, undefined, { signal: ctx.signal });
        run.produced = seq;
        yield { seq, note: Buffer.alloc(input.bytes, 'x').toString('latin1') };
      }
    } finally {
      run.isStopped = true;
    }
  }

  /**
   * The same feed; the developer forgot the signal of the call in its wait.
   * @yields {Tick} The next event, when the reader has room for it.
   */
  @Get('/ticks-forgotten')
  @EventStream({ id: 'seq', event: 'tick' })
  @Input(FeedQueryDto)
  @Output(TickDto)
  async *ticksForgotten(input: FeedQueryDto): AsyncGenerator<Tick> {
    const run = this._runs.open(input.run);
    try {
      for (let seq = 1; seq <= input.count; seq++) {
        await sleep(input.everyMs);
        run.produced = seq;
        yield { seq, note: Buffer.alloc(input.bytes, 'x').toString('latin1') };
      }
    } finally {
      run.isStopped = true;
    }
  }

  /**
   * The events of the one ticker every reader shares, from the moment the reader came. Nobody
   * can pause the ticker, so the route says `source: 'push'`: the server reads the events ahead
   * into its queue, where they are counted, and cuts a reader too far behind.
   * @yields {Tick} The next event of the ticker.
   */
  @Get('/shared')
  @EventStream({ id: 'seq', event: 'tick', source: 'push' })
  @Input(RunQueryDto)
  @Output(TickDto)
  async *shared(input: RunQueryDto, ctx: HandlerContext): AsyncGenerator<Tick> {
    const run = this._runs.open(input.run);
    try {
      for await (const tick of this._ticker.watch(ctx.signal)) {
        run.produced++;
        yield tick;
      }
    } finally {
      run.isStopped = true;
    }
  }
}
