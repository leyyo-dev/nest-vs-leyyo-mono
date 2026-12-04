import { EventEmitter, on } from 'node:events';
import { Injectable } from '@leyyo/core';
import type { Tick } from './tick.dto.ts';

/** A burst of the ticker. */
export interface Burst {
  count: number;
  bytes: number;
  everyMs: number;
}

/** The one source of stock events every reader of `/feed/shared` listens to; nobody can pause it. */
@Injectable()
export class Ticker {
  private readonly _events = new EventEmitter();
  private _produced = 0;

  constructor() {
    this._events.setMaxListeners(0);
  }

  /** The events the ticker made since the process started. */
  get produced(): number {
    return this._produced;
  }

  /** Makes `count` events, one every `everyMs`, whoever listens. */
  burst(burst: Burst): void {
    let left = burst.count;
    const timer = setInterval(() => {
      this._produced++;
      const note = Buffer.alloc(burst.bytes, 'x').toString('latin1');
      this._events.emit('tick', { seq: this._produced, note } satisfies Tick);
      left--;
      if (left === 0) {
        clearInterval(timer);
      }
    }, burst.everyMs);
  }

  /**
   * The events from now on, as `on` of `node:events` hands them out: it queues what was not taken
   * yet, and ends with an `AbortError` when the signal aborts.
   * @yields {Tick} The next event of the ticker.
   */
  async *watch(signal: AbortSignal): AsyncGenerator<Tick> {
    for await (const [tick] of on(this._events, 'tick', { signal })) {
      yield tick as Tick;
    }
  }
}
