import { fileURLToPath } from 'node:url';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DATABASE } from '../database.ts';
import { Bike } from './bike.entity.ts';
import { BikesController } from './bikes.controller.ts';

/** Release 2 that applies its pending migrations when it starts (`migrationsRun` of TypeORM). */
@Module({
  imports: [
    TypeOrmModule.forRoot({
      ...DATABASE,
      entities: [Bike],
      synchronize: false,
      migrations: [fileURLToPath(new URL('../migrations/*.js', import.meta.url))],
      migrationsRun: true,
    }),
    TypeOrmModule.forFeature([Bike]),
  ],
  controllers: [BikesController],
})
export class MigratingShopModule {}
