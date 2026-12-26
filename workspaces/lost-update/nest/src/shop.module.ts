import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DATABASE } from './bikes/database.ts';
import { CheckedBikesController } from './checked/checked-bikes.controller.ts';
import { CheckedBikesService } from './checked/checked-bikes.service.ts';
import { LockedBikesController } from './locked/locked-bikes.controller.ts';
import { StockService } from './locked/stock.service.ts';
import { Bike } from './saved/bike.entity.ts';
import { BikesController } from './saved/bikes.controller.ts';
import { BikesService } from './saved/bikes.service.ts';
import { VersionedBike } from './versioned/versioned-bike.entity.ts';
import { VersionedBikesController } from './versioned/versioned-bikes.controller.ts';
import { VersionedBikesService } from './versioned/versioned-bikes.service.ts';

/** The bike shop on TypeORM, as the database chapter of the NestJS documentation sets it up. */
@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: DATABASE.host,
      port: DATABASE.port,
      username: DATABASE.user,
      password: DATABASE.password,
      database: DATABASE.database,
      schema: DATABASE.schema,
      entities: [Bike, VersionedBike],
      // The suite creates the table both sides write to.
      synchronize: false,
      // The suite reads the statements of a PATCH (nvl-t1140); off otherwise, TypeORM's default.
      ...(process.env['NVL_SQL_LOG'] === 'on' ? { logging: ['query' as const] } : {}),
      ...(DATABASE.statementTimeoutMs === undefined
        ? {}
        : { extra: { statement_timeout: Number(DATABASE.statementTimeoutMs) } }),
    }),
    TypeOrmModule.forFeature([Bike, VersionedBike]),
  ],
  controllers: [
    BikesController,
    VersionedBikesController,
    CheckedBikesController,
    LockedBikesController,
  ],
  providers: [BikesService, VersionedBikesService, CheckedBikesService, StockService],
})
export class ShopModule {}
