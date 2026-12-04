import { Module } from '@nestjs/common';
import { TrailersController } from './trailers.controller.ts';
import { TrailersService } from './trailers.service.ts';

/** The trailers of the shop. */
@Module({
  controllers: [TrailersController],
  providers: [TrailersService],
})
export class TrailersModule {}
