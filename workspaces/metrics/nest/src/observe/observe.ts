import { createObserveModule } from '@nestjs/observe';

/** The module and the instrumentation hook, as the quick start of `@nestjs/observe` makes them. */
export const { ObserveModule, ObserveInstrument } = createObserveModule();
