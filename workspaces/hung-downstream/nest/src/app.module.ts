import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { QuotesController } from './quotes/quotes.controller.ts';
import { ReservationsController } from './quotes/reservations.controller.ts';
import { WarehouseClient } from './warehouse/warehouse.client.ts';
import { warehouseOptions } from './warehouse/warehouse.options.ts';

/** The quote desk; the warehouse service is at `WAREHOUSE_BASE_URL`. */
@Module({
  imports: [HttpModule.register({ baseURL: warehouseOptions.baseUrl })],
  controllers: [QuotesController, ReservationsController],
  providers: [WarehouseClient],
})
export class AppModule {}
