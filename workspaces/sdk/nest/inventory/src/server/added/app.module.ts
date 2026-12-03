import { Module } from '@nestjs/common';
import { StockService } from '../../stock/stock.service.ts';
import { InventoryController } from './inventory.controller.ts';

/** The inventory service, after the stock answer gained `warehouse`. */
@Module({ controllers: [InventoryController], providers: [StockService] })
export class AppModule {}
