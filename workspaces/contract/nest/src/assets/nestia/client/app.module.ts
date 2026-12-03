import { Module } from '@nestjs/common';
import { DeskController } from './desk.controller';

/** The sales desk; the stock service is at `STOCK_REMOTE_BASE_URL`. */
@Module({ controllers: [DeskController] })
export class AppModule {}
