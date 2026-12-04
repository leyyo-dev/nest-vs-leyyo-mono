import { Module } from '@nestjs/common';
import { LocksController } from './locks.controller.ts';
import { LocksService } from './locks.service.ts';

/** The locks of the shop. */
@Module({
  controllers: [LocksController],
  providers: [LocksService],
})
export class LocksModule {}
