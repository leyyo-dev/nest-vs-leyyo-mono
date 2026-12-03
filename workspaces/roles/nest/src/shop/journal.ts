import { Injectable } from '@nestjs/common';

/** What the work outside the handlers saw as the current user: the event handler and the job. */
@Injectable()
export class Journal {
  /** The user each handled `order.placed` event saw. */
  readonly events: string[] = [];
  /** The user each run of the stock job saw. */
  readonly jobs: string[] = [];
  /** The user a timer saw after the answer was sent. */
  readonly timers: string[] = [];
}
