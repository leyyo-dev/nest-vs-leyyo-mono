import { Fqn, inject, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { LedgerService } from '../areas/ledger.service.ts';
import { FQN } from '../leyyo/namespace.ts';

/** `GET /eager/ledger`: the ledger area (pg). Imported at start with its service and the package. */
@Controller({ path: '/eager/ledger' })
@Fqn(FQN)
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
