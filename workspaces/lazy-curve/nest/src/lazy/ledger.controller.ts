import { Controller, Get } from '@nestjs/common';
import { LazyModuleLoader } from '@nestjs/core';

/** `GET /ledger`: the ledger area (pg). */
@Controller('ledger')
export class LedgerController {
  constructor(private readonly lazyModuleLoader: LazyModuleLoader) {}

  /** Loads the ledger module on the first call (cached after it), then asks its service. */
  @Get()
  async quote(): Promise<string> {
    const { LedgerModule } = await import('./ledger.module.js');
    const moduleRef = await this.lazyModuleLoader.load(() => LedgerModule);
    const { LedgerService } = await import('../areas/ledger.service.js');
    return moduleRef.get(LedgerService).quote("O'Neil");
  }
}
