import { Body, Controller, Get, Post } from '@nestjs/common';
import type { Ledger } from './charge.ts';
import { LedgerService } from './ledger.service.ts';
import { ProviderModeDto } from './provider-mode.dto.ts';

/** What the scenarios read and set around the charges: the books and the provider's next answer. */
@Controller('ledger')
export class LedgerController {
  constructor(private readonly ledgerService: LedgerService) {}

  /** The number of charges and refunds booked so far. */
  @Get()
  read(): Ledger {
    return this.ledgerService.read();
  }

  /** Sets how the provider answers the next charge. */
  @Post('provider')
  setMode(@Body() dto: ProviderModeDto): Ledger {
    this.ledgerService.setMode(dto.mode);
    return this.ledgerService.read();
  }
}
