import { Module } from '@nestjs/common';
import { BottlesController } from './bottles.controller.ts';
import { BottlesService } from './bottles.service.ts';

/** The bottles of the shop. */
@Module({
  controllers: [BottlesController],
  providers: [BottlesService],
})
export class BottlesModule {}
