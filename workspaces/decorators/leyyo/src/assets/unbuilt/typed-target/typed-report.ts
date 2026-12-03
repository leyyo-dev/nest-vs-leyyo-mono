import { registry } from '@leyyo/core';
import { FQN } from '../../../shop/namespace.ts';

/** What `@TypedReport` takes. */
export interface ReportOptions {
  readonly kind: 'daily' | 'monthly';
}

/** A decorator the compiler takes on a method only. */
type MethodOnly = (
  value: (...args: never[]) => unknown,
  context: ClassMethodDecoratorContext,
) => void;

const reportDef = registry.define<ReportOptions>({
  fqn: FQN.of('TypedReport'),
  targets: ['method'],
});

/** `@Report` with the type of a method decorator as the result of its function. */
export const TypedReport = reportDef.factory((options: ReportOptions): MethodOnly =>
  reportDef.decorate(options),
);
