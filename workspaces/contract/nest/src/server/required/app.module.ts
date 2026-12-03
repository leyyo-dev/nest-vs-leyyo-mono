import { Module } from '@nestjs/common';
import { StockService } from '../v1/stock.service.ts';
import { StockController } from './stock.controller.ts';

/** The stock service. */
@Module({ controllers: [StockController], providers: [StockService] })
export class AppModule {}
