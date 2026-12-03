import { Inject } from '@leyyo/core';
import { BaseScheduler, Scheduler, type SchedulerContext } from '@leyyo/scheduler';
import { Trail } from '../shop/trail.ts';

/** What a trigger hands to a run: the name its hop has on the trail. */
export interface RestockPayload {
  readonly hop: string;
}

/** Orders new bikes from the maker; it has no pattern, an order triggers it. */
@Scheduler({ description: 'orders new bikes after a sale' })
export class RestockScheduler extends BaseScheduler<{ bikes: number }, RestockPayload> {
  @Inject(Trail)
  private accessor _trail!: Trail;

  /** One run. */
  override run(ctx: SchedulerContext<RestockPayload>): Promise<{ bikes: number }> {
    this._trail.note(ctx.payload?.hop ?? 'orders.scheduled');
    return Promise.resolve({ bikes: 1 });
  }
}
