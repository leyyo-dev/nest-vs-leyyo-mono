import { Module } from '@nestjs/common';
import { StockService } from '../../shared/stock.service';
import { StockController } from './stock.controller';

/** The stock service. */
@Module({ controllers: [StockController], providers: [StockService] })
export class AppModule {}
