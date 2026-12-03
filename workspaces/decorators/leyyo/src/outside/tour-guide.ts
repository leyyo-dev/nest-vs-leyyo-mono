import { Report } from '../decorators/report.ts';

/** The tours of the shop; a plain class with no decorator of its own, only one on a method. */
export class TourGuide {
  /** The tours of the day. */
  @Report({ kind: 'daily' })
  toursToday(): number {
    return 1;
  }
}
