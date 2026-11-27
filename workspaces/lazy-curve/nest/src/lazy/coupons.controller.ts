import { Controller, Get } from '@nestjs/common';
import { LazyModuleLoader } from '@nestjs/core';

/** `GET /coupons`: the coupons area (nanoid). */
@Controller('coupons')
export class CouponsController {
  constructor(private readonly lazyModuleLoader: LazyModuleLoader) {}

  /** Loads the coupons module on the first call (cached after it), then asks its service. */
  @Get()
  async issue(): Promise<string> {
    const { CouponsModule } = await import('./coupons.module.js');
    const moduleRef = await this.lazyModuleLoader.load(() => CouponsModule);
    const { CouponsService } = await import('../areas/coupons.service.js');
    return moduleRef.get(CouponsService).issue(10);
  }
}
