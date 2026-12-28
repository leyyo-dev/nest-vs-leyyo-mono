import { Fqn, inject, Lazy, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { LedgerService } from '../areas/ledger.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /ledger`: the ledger area (pg). Lazy: mounted from its record; this file, the service and the package load on the first call. */
@Controller({ path: '/ledger' })
@Fqn(FQN)
@Lazy()
@Public()
export class LedgerController {
  private readonly _ledger = inject(LedgerService);

  /** Asks the service of the area. */
  @Get()
  @NoInput()
  @Output('string')
  quote(): string {
    return this._ledger.quote("O'Neil");
  }
}
