import { join } from 'node:path';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AcceptLanguageResolver, I18nModule } from 'nestjs-i18n';
import { ConfigChangesController } from '../limits/config-changes.controller.ts';
import { LimitsController } from '../limits/limits.controller.ts';
import { LogsController } from '../logs/logs.controller.ts';
import { OrdersController } from '../orders/orders.controller.ts';

/**
 * What every variant shares: the config of `@nestjs/config` from the env file (`ENV_FILE`), the
 * texts of nestjs-i18n from a folder (`I18N_PATH`) that it watches, and the routes of the shop.
 */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: process.env['ENV_FILE'] ?? '.env' }),
    I18nModule.forRoot({
      fallbackLanguage: 'en',
      loaderOptions: {
        path: process.env['I18N_PATH'] ?? join(import.meta.dirname, '../assets/i18n/'),
        watch: true,
      },
      resolvers: [AcceptLanguageResolver],
    }),
  ],
  controllers: [LogsController, LimitsController, ConfigChangesController, OrdersController],
})
export class ShopModule {}
