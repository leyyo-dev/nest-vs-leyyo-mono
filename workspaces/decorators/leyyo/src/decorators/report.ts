import { registry } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** The category of the decorators that mark what the back office can run. */
export const BACK_OFFICE = 'velo-back-office';

/** What `@Report` takes. */
export interface ReportOptions {
  readonly kind: 'daily' | 'monthly';
}

registry.defineCategory(BACK_OFFICE);
const reportDef = registry.define<ReportOptions, 'method'>({
  fqn: FQN.of('Report'),
  targets: ['method'],
  category: BACK_OFFICE,
});

/** Marks a method as a report of the back office. */
export const Report = reportDef.factory((options: ReportOptions) => reportDef.decorate(options));
