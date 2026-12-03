import { join } from 'node:path';
import { Module } from '@nestjs/common';
import { AcceptLanguageResolver, I18nModule } from 'nestjs-i18n';
import { OrdersController } from './orders.controller.ts';
import { StockNotesService } from './stock-notes.service.ts';
import { StockController } from './stock.controller.ts';
import { StockService } from './stock.service.ts';

/** The shop with nestjs-i18n: the texts of `assets/i18n/{language}/*.json`, English the fallback. */
@Module({
  imports: [
    I18nModule.forRoot({
      fallbackLanguage: 'en',
      loaderOptions: { path: join(import.meta.dirname, '../assets/i18n/'), watch: false },
      resolvers: [AcceptLanguageResolver],
    }),
  ],
  controllers: [OrdersController, StockController],
  providers: [StockService, StockNotesService],
})
export class AppModule {}
