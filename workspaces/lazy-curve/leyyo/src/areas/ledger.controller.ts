import { Fqn, lazyEntry, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { FQN } from '../leyyo/namespace.ts';
import type { LedgerService } from './ledger.service.ts';

/** The service of the ledger unit, imported by the first call that asks for it. */
const ledger = lazyEntry<LedgerService>('velo.shop.LedgerService');

/** `GET /units/ledger`: the ledger area (pg). */
@Controller({ path: '/units/ledger' })
@Fqn(FQN)
@Public()
export class LedgerController {
  /** Loads the ledger unit on the first call, then asks its service. */
  @Get()
  @NoInput()
  @Output('string')
  async quote(): Promise<string> {
    return (await ledger.get()).quote("O'Neil");
  }
}
