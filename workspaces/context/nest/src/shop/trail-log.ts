import { Injectable, Logger } from '@nestjs/common';
import type { CallContext } from './call-context.ts';

/** What a place of the code knew about the call it ran in. */
export interface Seen extends CallContext {
  readonly hop: string;
}

/**
 * The trail of the calls: every hop adds what it knows of its call. The logger of NestJS has no
 * id of a call, so the id is written into the message here.
 */
@Injectable()
export class TrailLog {
  private readonly logger = new Logger(TrailLog.name);

  /** What the hops noted so far; `GET /trail` answers it. */
  readonly seen: Seen[] = [];

  /** Writes a log line for the hop and keeps the context it was given. */
  add(hop: string, context: CallContext): void {
    this.logger.log(`trail ${hop} correlation=${String(context.correlationId)}`);
    this.seen.push({ hop, ...context });
  }
}
