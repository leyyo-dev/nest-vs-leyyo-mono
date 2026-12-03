import { Inject, Input, NoInput, Output } from '@leyyo/core';
import { Get, Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import type { LedgerRecord } from './charge-record.ts';
import { LedgerDto, ProviderModeInput } from './charge.dto.ts';
import { Ledger } from './ledger.ts';

/** What the scenarios read and set around the charges: the books and the provider's next answer. */
@Controller({ path: '/ledger' })
@Public()
export class LedgerController {
  @Inject(Ledger)
  private accessor _ledger!: Ledger;

  /** The number of charges and refunds booked so far. */
  @Get()
  @NoInput()
  @Output(LedgerDto)
  read(): LedgerRecord {
    return this._ledger.record;
  }

  /** Sets how the provider answers the next charge. */
  @Post('/provider')
  @Input(ProviderModeInput)
  @Output(LedgerDto)
  setMode(input: ProviderModeInput): LedgerRecord {
    this._ledger.setMode(input.mode);
    return this._ledger.record;
  }
}
