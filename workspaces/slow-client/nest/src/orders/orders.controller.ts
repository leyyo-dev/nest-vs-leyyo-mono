import { Body, Controller, Post } from '@nestjs/common';
import { NewOrderDto } from './new-order.dto.ts';

/** The orders of the web shop: a JSON body the client may send slowly. */
@Controller('orders')
export class OrdersController {
  /** Places an order. */
  @Post()
  place(@Body() order: NewOrderDto): { sku: string; quantity: number } {
    return { sku: order.sku, quantity: order.quantity };
  }
}
