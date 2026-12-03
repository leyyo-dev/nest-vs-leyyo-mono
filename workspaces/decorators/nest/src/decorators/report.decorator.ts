import { Reflector } from '@nestjs/core';

/** What `@Report` takes. */
export interface ReportOptions {
  readonly kind: 'daily' | 'monthly';
}

/** Marks a method as a report of the back office. */
export const Report = Reflector.createDecorator<ReportOptions>();
