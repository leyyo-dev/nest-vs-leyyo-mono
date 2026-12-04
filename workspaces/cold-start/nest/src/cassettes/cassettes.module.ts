import { Module } from '@nestjs/common';
import { CassettesController } from './cassettes.controller.ts';
import { CassettesService } from './cassettes.service.ts';

/** The cassettes of the shop. */
@Module({
  controllers: [CassettesController],
  providers: [CassettesService],
})
export class CassettesModule {}
