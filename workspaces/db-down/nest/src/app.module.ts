import { Module } from '@nestjs/common';
import { HealthModule } from './health/health.module.ts';
import { ShopModule } from './shop.module.ts';

/** The web shop with its probes. */
@Module({ imports: [ShopModule, HealthModule] })
export class AppModule {}
