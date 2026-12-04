import { Module } from '@nestjs/common';
import { SaddlesController } from './saddles.controller.ts';
import { SaddlesService } from './saddles.service.ts';

/** The saddles of the shop. */
@Module({
  controllers: [SaddlesController],
  providers: [SaddlesService],
})
export class SaddlesModule {}
