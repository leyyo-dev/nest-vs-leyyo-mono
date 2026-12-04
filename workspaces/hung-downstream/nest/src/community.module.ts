import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { CommunityQuotesController } from './quotes/community-quotes.controller.ts';
import { CommunityReservationsController } from './quotes/community-reservations.controller.ts';
import { CommunityWarehouseClient } from './warehouse/community-warehouse.client.ts';
import { warehouseOptions } from './warehouse/warehouse.options.ts';

/** The quote desk with axios-retry and opossum; the warehouse service is at `WAREHOUSE_BASE_URL`. */
@Module({
  imports: [HttpModule.register({ baseURL: warehouseOptions.baseUrl })],
  controllers: [CommunityQuotesController, CommunityReservationsController],
  providers: [CommunityWarehouseClient],
})
export class CommunityModule {}
