import { Module } from '@nestjs/common';
import { TubesController } from './tubes.controller.ts';
import { TubesService } from './tubes.service.ts';

/** The tubes of the shop. */
@Module({
  controllers: [TubesController],
  providers: [TubesService],
})
export class TubesModule {}
