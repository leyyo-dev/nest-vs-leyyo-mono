import { Module } from '@nestjs/common';
import { BillingController } from './billing/billing.controller.ts';
import { InvoiceHandlers } from './billing/invoice.handlers.ts';
import { ParcelHandlers } from './shipping/parcel.handlers.ts';
import { ShippingController } from './shipping/shipping.controller.ts';

/** The same shop with the shipping controller listed first. */
@Module({
  controllers: [ShippingController, ParcelHandlers, BillingController, InvoiceHandlers],
})
export class AppModule {}
