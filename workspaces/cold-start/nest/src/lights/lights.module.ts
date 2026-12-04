import { Module } from '@nestjs/common';
import { LightsController } from './lights.controller.ts';
import { LightsService } from './lights.service.ts';

/** The lights of the shop. */
@Module({
  controllers: [LightsController],
  providers: [LightsService],
})
export class LightsModule {}
