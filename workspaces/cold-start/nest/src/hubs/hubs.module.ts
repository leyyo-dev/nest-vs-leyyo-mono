import { Module } from '@nestjs/common';
import { HubsController } from './hubs.controller.ts';
import { HubsService } from './hubs.service.ts';

/** The hubs of the shop. */
@Module({
  controllers: [HubsController],
  providers: [HubsService],
})
export class HubsModule {}
