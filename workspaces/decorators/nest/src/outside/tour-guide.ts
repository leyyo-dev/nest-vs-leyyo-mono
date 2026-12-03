import { Report } from '../decorators/report.decorator.ts';

/** The tours of the shop; a plain class, in no module, with a decorator on a method only. */
export class TourGuide {
  /** The tours of the day. */
  @Report({ kind: 'daily' })
  toursToday(): number {
    return 1;
  }
}
