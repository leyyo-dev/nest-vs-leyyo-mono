import { Module } from '@nestjs/common';
import { GripsController } from './grips.controller.ts';
import { GripsService } from './grips.service.ts';

/** The grips of the shop. */
@Module({
  controllers: [GripsController],
  providers: [GripsService],
})
export class GripsModule {}
