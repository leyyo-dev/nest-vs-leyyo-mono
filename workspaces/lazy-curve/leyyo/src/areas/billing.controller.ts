import { Fqn, lazyEntry, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../leyyo/namespace.ts';
import type { BillingService } from './billing.service.ts';

/** The service of the billing unit, imported by the first call that asks for it. */
const billing = lazyEntry<BillingService>('velo.shop.BillingService');

/** `GET /units/billing`: the billing area (stripe). */
@Controller({ path: '/units/billing' })
@Fqn(FQN)
@Public()
export class BillingController {
  /** Loads the billing unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async invoice(): Promise<string> {
    return (await billing.get()).invoice(1250);
  }
}
