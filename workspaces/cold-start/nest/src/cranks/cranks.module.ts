import { Module } from '@nestjs/common';
import { CranksController } from './cranks.controller.ts';
import { CranksService } from './cranks.service.ts';

/** The cranks of the shop. */
@Module({
  controllers: [CranksController],
  providers: [CranksService],
})
export class CranksModule {}
