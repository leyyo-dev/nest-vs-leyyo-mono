import { Controller, Get, Module } from '@nestjs/common';
import { LedgerService } from '../areas/ledger.service.ts';

/** `GET /ledger`: the ledger area (pg). */
@Controller('ledger')
class LedgerController {
  constructor(private readonly ledger: LedgerService) {}

  /** Asks the service of the area. */
  @Get()
  quote(): string {
    return this.ledger.quote("O'Neil");
  }
}

/** The ledger area, imported by the application module. */
@Module({ controllers: [LedgerController], providers: [LedgerService] })
export class LedgerModule {}
