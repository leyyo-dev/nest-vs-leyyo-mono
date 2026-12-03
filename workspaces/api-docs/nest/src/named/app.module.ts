import { Module } from '@nestjs/common';
import { BillingController } from './billing/billing.controller.ts';
import { InvoiceHandlers } from './billing/invoice.handlers.ts';
import { ParcelHandlers } from './shipping/parcel.handlers.ts';
import { ShippingController } from './shipping/shipping.controller.ts';

/** The shop with a schema name on each `Address` class (`@ApiSchema`). */
@Module({
  controllers: [BillingController, InvoiceHandlers, ShippingController, ParcelHandlers],
})
export class AppModule {}
