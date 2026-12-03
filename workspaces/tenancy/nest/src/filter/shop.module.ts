import { MikroOrmModule } from '@mikro-orm/nestjs';
import { SqliteDriver } from '@mikro-orm/sqlite';
import { CacheModule } from '@nestjs/cache-manager';
import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Bike } from './bike.entity.ts';
import { BikesController, LaterController } from './bikes.controller.ts';
import { BikesRepository } from './bikes.repository.ts';
import { PriceListService } from './price-list.service.ts';
import { StockJob } from './stock.job.ts';
import { TenantFilterInterceptor } from './tenant-filter.interceptor.ts';

/** The shops behind a filter of MikroORM: SQLite in memory, the cache in memory. */
@Module({
  imports: [
    CacheModule.register(),
    MikroOrmModule.forRoot({ driver: SqliteDriver, dbName: ':memory:', entities: [Bike] }),
  ],
  controllers: [BikesController, LaterController],
  providers: [
    BikesRepository,
    PriceListService,
    StockJob,
    { provide: APP_INTERCEPTOR, useClass: TenantFilterInterceptor },
  ],
})
export class ShopModule {}
