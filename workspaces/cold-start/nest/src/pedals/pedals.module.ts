import { Module } from '@nestjs/common';
import { PedalsController } from './pedals.controller.ts';
import { PedalsService } from './pedals.service.ts';

/** The pedals of the shop. */
@Module({
  controllers: [PedalsController],
  providers: [PedalsService],
})
export class PedalsModule {}
