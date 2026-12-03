import { asl, callLanguage, Injectable, InjectLogger, type Logger } from '@leyyo/core';
import { caller } from '@leyyo/caller';

/** What a place of the code knew about the call it ran in. */
export interface Seen {
  readonly hop: string;
  readonly correlationId: string | undefined;
  readonly caller: string | undefined;
  readonly language: string | undefined;
}

/**
 * The trail of the calls: every hop asks it to note the call it runs in. Nothing is handed to
 * it but the name of the hop; the id, the caller and the language come from the call's context.
 */
@Injectable()
export class Trail {
  @InjectLogger()
  private accessor _log!: Logger;

  /** What the hops noted so far; `GET /trail` answers it. */
  readonly seen: Seen[] = [];

  /** Writes a log line for the hop and keeps what the context held. */
  note(hop: string): void {
    this._log.info('trail', { hop });
    this.seen.push({
      hop,
      correlationId: asl.correlationId,
      caller: caller.userId,
      language: callLanguage.value,
    });
  }
}
