import { Module } from '@nestjs/common';
import { PumpsController } from './pumps.controller.ts';
import { PumpsService } from './pumps.service.ts';

/** The pumps of the shop. */
@Module({
  controllers: [PumpsController],
  providers: [PumpsService],
})
export class PumpsModule {}
