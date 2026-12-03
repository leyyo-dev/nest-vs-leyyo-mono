import { Module } from '@nestjs/common';
import { BikesController } from './bikes.controller.ts';

/** The shop; the mistake is in the controller. */
@Module({
  controllers: [BikesController],
})
export class AppModule {}
