import { Module } from '@nestjs/common';
import { OrdersController } from './orders.controller.ts';
import { OrdersService } from './orders.service.ts';
import { PaymentsService } from './payments.service.ts';
import { ORDERS_API, PAYMENTS_API } from './shop-api.ts';

/** The orders and the payments of the web shop in one module, each also under its token. */
@Module({
  controllers: [OrdersController],
  providers: [
    OrdersService,
    PaymentsService,
    { provide: ORDERS_API, useExisting: OrdersService },
    { provide: PAYMENTS_API, useExisting: PaymentsService },
  ],
})
export class AppModule {}
