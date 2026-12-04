import { Module } from '@nestjs/common';
import { KickstandsController } from './kickstands.controller.ts';
import { KickstandsService } from './kickstands.service.ts';

/** The kickstands of the shop. */
@Module({
  controllers: [KickstandsController],
  providers: [KickstandsService],
})
export class KickstandsModule {}
