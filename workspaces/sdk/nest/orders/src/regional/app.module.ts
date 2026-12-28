import { Module } from '@nestjs/common';
import { InventoryClientModule } from '@leyyo/vs-nest-sdk-nest-inventory-sdk';
import { RegionalController } from './regional.controller.ts';

/** A regional inventory; the central inventory is at `UPSTREAM_BASE_URL`. */
@Module({
  imports: [
    InventoryClientModule.register({
      baseUrl: process.env['UPSTREAM_BASE_URL'] ?? 'http://127.0.0.1:7262',
      timeoutMs: 3000,
    }),
  ],
  controllers: [RegionalController],
})
export class AppModule {}
