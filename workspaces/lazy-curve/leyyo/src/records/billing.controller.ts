import { Fqn, inject, Lazy, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { BillingService } from '../areas/billing.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /billing`: the billing area (stripe). Lazy: mounted from its record; this file, the service and the package load on the first call. */
@Controller({ path: '/billing' })
@Fqn(FQN)
@Lazy()
@Public()
export class BillingController {
  private readonly _billing = inject(BillingService);

  /** Asks the service of the area. */
  @Get()
  @NoInput()
  @Output('string')
  invoice(): string {
    return this._billing.invoice(1250);
  }
}
