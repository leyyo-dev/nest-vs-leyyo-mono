import { Fqn, inject, Lazy, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { CouponsService } from '../areas/coupons.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /coupons`: the coupons area (nanoid). Lazy: mounted from its record; this file, the service and the package load on the first call. */
@Controller({ path: '/coupons' })
@Fqn(FQN)
@Lazy()
@Public()
export class CouponsController {
  private readonly _coupons = inject(CouponsService);

  /** Asks the service of the area. */
  @Get()
  @NoInput()
  @Output('string')
  issue(): string {
    return this._coupons.issue(10);
  }
}
