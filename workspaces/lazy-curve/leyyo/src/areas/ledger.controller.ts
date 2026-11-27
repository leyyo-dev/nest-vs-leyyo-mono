import { catalog, container, Fqn, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../namespace.ts';
import type { LedgerService } from './ledger.service.ts';

/** `GET /ledger`: the ledger area (pg). */
@Controller({ path: '/ledger' })
@Fqn(FQN)
@Public()
export class LedgerController {
  /** Loads the ledger unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async quote(): Promise<string> {
    const service = (await catalog.resolve('velo.shop.LedgerService')) as typeof LedgerService;
    return container.get(service).quote("O'Neil");
  }
}
