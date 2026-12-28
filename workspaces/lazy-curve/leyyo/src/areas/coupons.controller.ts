import { Fqn, lazyEntry, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../leyyo/namespace.ts';
import type { CouponsService } from './coupons.service.ts';

/** The service of the coupons unit, imported by the first call that asks for it. */
const coupons = lazyEntry<CouponsService>('velo.shop.CouponsService');

/** `GET /units/coupons`: the coupons area (nanoid). */
@Controller({ path: '/units/coupons' })
@Fqn(FQN)
@Public()
export class CouponsController {
  /** Loads the coupons unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async issue(): Promise<string> {
    return (await coupons.get()).issue(10);
  }
}
