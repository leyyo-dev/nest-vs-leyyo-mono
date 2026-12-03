import { Module } from '@nestjs/common';
import { StockService } from '../../shared/stock.service';
import { InventoryController } from './inventory.controller';

/** The inventory service, after reservations gained `SkuRetiredException`. */
@Module({ controllers: [InventoryController], providers: [StockService] })
export class AppModule {}
