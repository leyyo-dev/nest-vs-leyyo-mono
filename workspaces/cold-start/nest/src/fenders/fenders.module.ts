import { Module } from '@nestjs/common';
import { FendersController } from './fenders.controller.ts';
import { FendersService } from './fenders.service.ts';

/** The fenders of the shop. */
@Module({
  controllers: [FendersController],
  providers: [FendersService],
})
export class FendersModule {}
