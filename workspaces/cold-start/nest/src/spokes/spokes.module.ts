import { Module } from '@nestjs/common';
import { SpokesController } from './spokes.controller.ts';
import { SpokesService } from './spokes.service.ts';

/** The spokes of the shop. */
@Module({
  controllers: [SpokesController],
  providers: [SpokesService],
})
export class SpokesModule {}
