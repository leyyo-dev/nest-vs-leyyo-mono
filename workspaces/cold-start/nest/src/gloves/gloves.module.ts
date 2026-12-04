import { Module } from '@nestjs/common';
import { GlovesController } from './gloves.controller.ts';
import { GlovesService } from './gloves.service.ts';

/** The gloves of the shop. */
@Module({
  controllers: [GlovesController],
  providers: [GlovesService],
})
export class GlovesModule {}
