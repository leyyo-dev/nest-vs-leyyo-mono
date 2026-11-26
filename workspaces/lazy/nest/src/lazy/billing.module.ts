import { Module } from '@nestjs/common';
import { BillingService } from '../areas/billing.service.ts';

/** The billing area, loaded by `LazyModuleLoader`; it has no controllers. */
@Module({ providers: [BillingService] })
export class BillingModule {}
