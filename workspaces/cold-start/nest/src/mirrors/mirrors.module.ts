import { Module } from '@nestjs/common';
import { MirrorsController } from './mirrors.controller.ts';
import { MirrorsService } from './mirrors.service.ts';

/** The mirrors of the shop. */
@Module({
  controllers: [MirrorsController],
  providers: [MirrorsService],
})
export class MirrorsModule {}
