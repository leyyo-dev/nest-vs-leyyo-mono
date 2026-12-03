import { AsyncLocalStorage } from 'node:async_hooks';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { SqliteDriver } from '@mikro-orm/sqlite';
import { CacheModule } from '@nestjs/cache-manager';
import { Module, type MiddlewareConsumer, type NestModule } from '@nestjs/common';
import { AlsModule, type TenantStore } from './als.module.ts';
import { Bike } from './bike.entity.ts';
import { BikesController, LaterController } from './bikes.controller.ts';
import { BikesRepository } from './bikes.repository.ts';
import { PriceListService } from './price-list.service.ts';
import { StockJob } from './stock.job.ts';
import { TenantContext } from './tenant.context.ts';

/** A request as the tenant middleware reads it. */
interface HeaderRequest {
  readonly headers: Readonly<Record<string, string | string[] | undefined>>;
}

/** The shops with a hand-written tenant condition: SQLite in memory, the cache in memory. */
@Module({
  imports: [
    AlsModule,
    CacheModule.register(),
    MikroOrmModule.forRoot({ driver: SqliteDriver, dbName: ':memory:', entities: [Bike] }),
  ],
  controllers: [BikesController, LaterController],
  providers: [TenantContext, BikesRepository, PriceListService, StockJob],
})
export class ShopModule implements NestModule {
  constructor(private readonly als: AsyncLocalStorage<TenantStore>) {}

  /**
   * Reads the shop of the caller from the `Tenant-Id` header into the store of the call: a
   * stand-in for the claim of a token, the same on the Leyyo side.
   */
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply((req: HeaderRequest, _res: unknown, next: () => void) => {
        const tenant = req.headers['tenant-id'];
        this.als.run({ tenantId: typeof tenant === 'string' ? tenant : undefined }, next);
      })
      .forRoutes('*path');
  }
}
