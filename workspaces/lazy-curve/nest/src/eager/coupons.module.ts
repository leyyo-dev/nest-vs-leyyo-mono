import { Controller, Get, Module } from '@nestjs/common';
import { CouponsService } from '../areas/coupons.service.ts';

/** `GET /coupons`: the coupons area (nanoid). */
@Controller('coupons')
class CouponsController {
  constructor(private readonly coupons: CouponsService) {}

  /** Asks the service of the area. */
  @Get()
  issue(): string {
    return this.coupons.issue(10);
  }
}

/** The coupons area, imported by the application module. */
@Module({ controllers: [CouponsController], providers: [CouponsService] })
export class CouponsModule {}
