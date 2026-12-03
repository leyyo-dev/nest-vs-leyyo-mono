import { Module } from '@nestjs/common';
import { OrdersController } from './orders.controller.ts';
import { OrdersService } from './orders.service.ts';
import { PaymentsService } from './payments.service.ts';

/** The orders and the payments of the web shop in one module. */
@Module({ controllers: [OrdersController], providers: [OrdersService, PaymentsService] })
export class AppModule {}
