import { Module } from '@nestjs/common';
import { BellsController } from './bells.controller.ts';
import { BellsService } from './bells.service.ts';

/** The bells of the shop. */
@Module({
  controllers: [BellsController],
  providers: [BellsService],
})
export class BellsModule {}
