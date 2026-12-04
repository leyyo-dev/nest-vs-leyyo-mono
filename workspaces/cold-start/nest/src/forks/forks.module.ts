import { Module } from '@nestjs/common';
import { ForksController } from './forks.controller.ts';
import { ForksService } from './forks.service.ts';

/** The forks of the shop. */
@Module({
  controllers: [ForksController],
  providers: [ForksService],
})
export class ForksModule {}
