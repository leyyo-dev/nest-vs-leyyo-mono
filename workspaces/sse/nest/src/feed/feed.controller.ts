import { Controller, Query, Sse, type MessageEvent } from '@nestjs/common';
import { finalize, interval, map, Observable, take, tap } from 'rxjs';
import { FeedQueryDto } from './feed-query.dto.ts';
import { FeedRunsService } from './feed-runs.service.ts';
import { RunQueryDto } from './run-query.dto.ts';
import { TickerService, type Tick } from './ticker.service.ts';

/** A feed kept short of the default: a reader may be this many characters behind. */
const TIGHT_PENDING_LENGTH = 256 * 1024;

/** A text of its own for every event, so an event that waits holds its own memory. */
const noteOf = (bytes: number): string => Buffer.alloc(bytes, 'x').toString('latin1');

const toEvent = (tick: Tick): MessageEvent => ({ type: 'tick', id: String(tick.seq), data: tick });

/** The stock feed as server-sent events. */
@Controller('feed')
export class FeedController {
  constructor(
    private readonly runs: FeedRunsService,
    private readonly ticker: TickerService,
  ) {}

  /** A feed of its own for the reader: `count` events, one every `everyMs`. */
  @Sse('ticks')
  ticks(@Query() query: FeedQueryDto): Observable<MessageEvent> {
    return this.feed(query);
  }

  /** The same feed with `maxPendingDataLength` set by the team. */
  @Sse('ticks-tight', { maxPendingDataLength: TIGHT_PENDING_LENGTH })
  ticksTight(@Query() query: FeedQueryDto): Observable<MessageEvent> {
    return this.feed(query);
  }

  /** The same feed from a timer of its own; the developer forgot the teardown of the observable. */
  @Sse('ticks-forgotten')
  ticksForgotten(@Query() query: FeedQueryDto): Observable<MessageEvent> {
    const run = this.runs.open(query.run);
    return new Observable<MessageEvent>((subscriber) => {
      const timer = setInterval(() => {
        run.produced++;
        subscriber.next(toEvent({ seq: run.produced, note: noteOf(query.bytes) }));
        if (run.produced === query.count) {
          clearInterval(timer);
          run.isStopped = true;
          subscriber.complete();
        }
      }, query.everyMs);
    });
  }

  /** The events of the one ticker every reader shares, from the moment the reader came. */
  @Sse('shared')
  shared(@Query() query: RunQueryDto): Observable<MessageEvent> {
    const run = this.runs.open(query.run);
    return this.ticker.watch().pipe(
      tap(() => {
        run.produced++;
      }),
      map(toEvent),
      finalize(() => {
        run.isStopped = true;
      }),
    );
  }

  private feed(query: FeedQueryDto): Observable<MessageEvent> {
    const run = this.runs.open(query.run);
    return interval(query.everyMs).pipe(
      take(query.count),
      map((index) => {
        run.produced = index + 1;
        return toEvent({ seq: index + 1, note: noteOf(query.bytes) });
      }),
      finalize(() => {
        run.isStopped = true;
      }),
    );
  }
}
