import { Module } from '@nestjs/common';
import { FramesController } from './frames.controller.ts';
import { FramesService } from './frames.service.ts';

/** The frames of the shop. */
@Module({
  controllers: [FramesController],
  providers: [FramesService],
})
export class FramesModule {}
