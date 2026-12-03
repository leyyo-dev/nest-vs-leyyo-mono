import { Injectable } from '@nestjs/common';
import { constructed } from '../shop/constructions.ts';
import { TrailLog } from '../shop/trail-log.ts';
import { RequestContext } from './request-context.ts';

/** Notes a hop with the context of the injected request; request-scoped, since it injects it. */
@Injectable()
export class ScopedTrail {
  constructor(
    private readonly trail: TrailLog,
    private readonly context: RequestContext,
  ) {
    constructed('ScopedTrail');
  }

  /** Nothing is handed to it but the name of the hop. */
  note(hop: string): void {
    this.trail.add(hop, {
      correlationId: this.context.correlationId,
      caller: this.context.caller,
      language: this.context.language,
    });
  }
}
