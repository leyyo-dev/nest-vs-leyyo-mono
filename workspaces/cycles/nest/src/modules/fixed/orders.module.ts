import { forwardRef, Module } from '@nestjs/common';
import { OrdersController } from './orders.controller.ts';
import { OrdersService } from './orders.service.ts';
import { PaymentsModule } from './payments.module.ts';

/** The orders of the web shop; its controller asks the payments of the payments module. */
@Module({
  imports: [forwardRef(() => PaymentsModule)],
  controllers: [OrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
