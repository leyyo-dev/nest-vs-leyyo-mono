import { Controller, Get } from '@nestjs/common';
import { LazyModuleLoader } from '@nestjs/core';

/** `GET /billing`: the billing area (stripe). */
@Controller('billing')
export class BillingController {
  constructor(private readonly lazyModuleLoader: LazyModuleLoader) {}

  /** Loads the billing module on the first call (cached after it), then asks its service. */
  @Get()
  async invoice(): Promise<string> {
    const { BillingModule } = await import('./billing.module.js');
    const moduleRef = await this.lazyModuleLoader.load(() => BillingModule);
    const { BillingService } = await import('../areas/billing.service.js');
    return moduleRef.get(BillingService).invoice(1250);
  }
}
