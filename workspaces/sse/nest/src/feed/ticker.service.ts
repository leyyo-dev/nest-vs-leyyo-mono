import { Injectable } from '@nestjs/common';
import { Subject, type Observable } from 'rxjs';
import type { BurstDto } from './burst.dto.ts';

/** One event of the stock feed. */
export interface Tick {
  /** The place of the event in its feed, from 1; the id of the event. */
  seq: number;
  /** The text of the event; its length is the size the scenario asked for. */
  note: string;
}

/** The one source of stock events every reader of `/feed/shared` listens to; nobody can pause it. */
@Injectable()
export class TickerService {
  private readonly ticks = new Subject<Tick>();
  private made = 0;

  /** The events the ticker made since the process started. */
  get produced(): number {
    return this.made;
  }

  /** Makes `count` events, one every `everyMs`, whoever listens. */
  burst(burst: BurstDto): void {
    let left = burst.count;
    const timer = setInterval(() => {
      this.made++;
      this.ticks.next({
        seq: this.made,
        note: Buffer.alloc(burst.bytes, 'x').toString('latin1'),
      });
      left--;
      if (left === 0) {
        clearInterval(timer);
      }
    }, burst.everyMs);
  }

  /** The events from now on. */
  watch(): Observable<Tick> {
    return this.ticks.asObservable();
  }
}
