import { Controller, Get, Module } from '@nestjs/common';
import { BillingService } from '../areas/billing.service.ts';

/** `GET /billing`: the billing area (stripe). */
@Controller('billing')
class BillingController {
  constructor(private readonly billing: BillingService) {}

  /** Asks the service of the area. */
  @Get()
  invoice(): string {
    return this.billing.invoice(1250);
  }
}

/** The billing area, imported by the application module. */
@Module({ controllers: [BillingController], providers: [BillingService] })
export class BillingModule {}
