import { Module } from '@nestjs/common';
import { BrakesController } from './brakes.controller.ts';
import { BrakesService } from './brakes.service.ts';

/** The brakes of the shop. */
@Module({
  controllers: [BrakesController],
  providers: [BrakesService],
})
export class BrakesModule {}
