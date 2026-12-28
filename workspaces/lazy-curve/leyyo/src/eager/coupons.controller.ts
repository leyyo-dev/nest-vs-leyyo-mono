import { Fqn, inject, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { CouponsService } from '../areas/coupons.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /eager/coupons`: the coupons area (nanoid). Imported at start with its service and the package. */
@Controller({ path: '/eager/coupons' })
@Fqn(FQN)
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
