import { catalog, container, Fqn, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../namespace.ts';
import type { CouponsService } from './coupons.service.ts';

/** `GET /coupons`: the coupons area (nanoid). */
@Controller({ path: '/coupons' })
@Fqn(FQN)
@Public()
export class CouponsController {
  /** Loads the coupons unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async issue(): Promise<string> {
    const service = (await catalog.resolve('velo.shop.CouponsService')) as typeof CouponsService;
    return container.get(service).issue(10);
  }
}
