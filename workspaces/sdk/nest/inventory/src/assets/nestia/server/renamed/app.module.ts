import { Module } from '@nestjs/common';
import { StockService } from '../../shared/stock.service';
import { InventoryController } from './inventory.controller';

/** The inventory service, after `available` became `inStock`. */
@Module({ controllers: [InventoryController], providers: [StockService] })
export class AppModule {}
