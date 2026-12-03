import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BikesModule } from '../bikes/bikes.module.ts';
import { LaterModule } from '../later/later.module.ts';
import { RentalsModule } from '../rentals/rentals.module.ts';
import { DATABASE } from './database.ts';

/** The web shop on TypeORM, as the database chapter of the NestJS documentation sets it up. */
@Module({
  imports: [TypeOrmModule.forRoot(DATABASE), BikesModule, RentalsModule, LaterModule],
})
export class AppModule {}
