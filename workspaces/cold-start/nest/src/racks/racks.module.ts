import { Module } from '@nestjs/common';
import { RacksController } from './racks.controller.ts';
import { RacksService } from './racks.service.ts';

/** The racks of the shop. */
@Module({
  controllers: [RacksController],
  providers: [RacksService],
})
export class RacksModule {}
