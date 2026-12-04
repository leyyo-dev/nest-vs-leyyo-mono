import { Module } from '@nestjs/common';
import { ChargersController } from './chargers.controller.ts';
import { ChargersService } from './chargers.service.ts';

/** The chargers of the shop. */
@Module({
  controllers: [ChargersController],
  providers: [ChargersService],
})
export class ChargersModule {}
