import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AboutController } from './about.controller.ts';
import { Bike } from './bikes/bike.entity.ts';
import { BikesController } from './bikes/bikes.controller.ts';
import { BikesService } from './bikes/bikes.service.ts';
import { DATABASE, START } from './database.ts';

/** The web shop on TypeORM, as the database chapter of the NestJS documentation sets it up. */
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
      entities: [Bike],
      // The suite creates the table both sides read.
      synchronize: false,
      ...START,
    }),
    TypeOrmModule.forFeature([Bike]),
  ],
  controllers: [AboutController, BikesController],
  providers: [BikesService],
})
export class ShopModule {}
