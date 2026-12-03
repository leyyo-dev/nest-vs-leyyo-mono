import { forwardRef, Module } from '@nestjs/common';
import { OrdersModule } from './orders.module.ts';
import { PaymentsService } from './payments.service.ts';

/** The payments of the web shop; its service asks the orders of the orders module. */
@Module({
  imports: [forwardRef(() => OrdersModule)],
  providers: [PaymentsService],
  exports: [PaymentsService],
})
export class PaymentsModule {}
