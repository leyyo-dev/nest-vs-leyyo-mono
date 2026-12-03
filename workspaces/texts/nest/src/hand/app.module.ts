import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { OrdersController } from './orders.controller.ts';
import { StockNotesService } from './stock-notes.service.ts';
import { StockController } from './stock.controller.ts';
import { StockService } from './stock.service.ts';
import { TextsFilter } from './texts.filter.ts';
import { TextsService } from './texts.service.ts';

/** The shop with the texts the team keeps by hand. */
@Module({
  controllers: [OrdersController, StockController],
  providers: [
    TextsService,
    StockService,
    StockNotesService,
    { provide: APP_FILTER, useClass: TextsFilter },
  ],
})
export class AppModule {}
