import { Fqn, inject, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { BillingService } from '../billing/billing.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /eager/billing`: an invoice of a rental. Eager: imported at start with its service and the package. */
@Controller({ path: '/eager/billing' })
@Fqn(FQN)
@Public()
export class BillingController {
  private readonly _billing = inject(BillingService);

  /** Asks the service of the area. */
  @Get()
  @NoInput()
  @Output('string')
  invoice(): string {
    return this._billing.invoice(4_500);
  }
}
