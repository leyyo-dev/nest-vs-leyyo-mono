import { Module } from '@nestjs/common';
import { TiresController } from './tires.controller.ts';
import { TiresService } from './tires.service.ts';

/** The tires of the shop. */
@Module({
  controllers: [TiresController],
  providers: [TiresService],
})
export class TiresModule {}
