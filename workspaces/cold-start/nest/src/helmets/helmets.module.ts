import { Module } from '@nestjs/common';
import { HelmetsController } from './helmets.controller.ts';
import { HelmetsService } from './helmets.service.ts';

/** The helmets of the shop. */
@Module({
  controllers: [HelmetsController],
  providers: [HelmetsService],
})
export class HelmetsModule {}
