import { Module } from '@nestjs/common';
import { LedgerService } from '../areas/ledger.service.ts';

/** The ledger area, loaded by `LazyModuleLoader`; it has no controllers. */
@Module({ providers: [LedgerService] })
export class LedgerModule {}
