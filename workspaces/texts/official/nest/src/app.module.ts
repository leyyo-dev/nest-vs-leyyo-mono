import { join } from 'node:path';
import { Module } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { I18nModule, I18nValidationPipe, JsonI18nLoader } from '@nestjs/i18n';
import { OrdersController } from './orders.controller.ts';
import { StockNotesService } from './stock-notes.service.ts';
import { StockController } from './stock.controller.ts';
import { StockService } from './stock.service.ts';
import './translations.ts';

/**
 * The shop with @nestjs/i18n: the texts of `assets/i18n/{locale}/*.json`, English the default.
 * The resolver is the default one, `Accept-Language`.
 */
@Module({
  imports: [
    I18nModule.forRoot({
      defaultLocale: 'en',
      loader: new JsonI18nLoader({ path: join(import.meta.dirname, 'assets/i18n') }),
    }),
  ],
  controllers: [OrdersController, StockController],
  providers: [
    StockService,
    StockNotesService,
    { provide: APP_PIPE, useValue: new I18nValidationPipe({ whitelist: true, transform: true }) },
  ],
})
export class AppModule {}
