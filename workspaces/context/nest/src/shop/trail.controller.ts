import { Controller, Get } from '@nestjs/common';
import { constructions } from './constructions.ts';
import { TrailLog, type Seen } from './trail-log.ts';

/** Shows the trail of the service to the scenario suite. */
@Controller()
export class TrailController {
  constructor(private readonly trail: TrailLog) {}

  /** What the hops of this service noted so far. */
  @Get('trail')
  seen(): readonly Seen[] {
    return this.trail.seen;
  }

  /** How often each class was constructed since the start. */
  @Get('constructions')
  constructions(): Readonly<Record<string, number>> {
    return constructions;
  }
}
