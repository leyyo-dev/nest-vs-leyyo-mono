import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Bike } from '../bikes/bike.entity.ts';
import { DATABASE } from '../shop/database.ts';
import { BikesController } from './bikes.controller.ts';
import { BikesService } from './bikes.service.ts';

/** The bikes on `@dataui/crud` and `@dataui/crud-typeorm`. */
@Module({
  imports: [TypeOrmModule.forRoot(DATABASE), TypeOrmModule.forFeature([Bike])],
  controllers: [BikesController],
  providers: [BikesService],
})
export class AppModule {}
