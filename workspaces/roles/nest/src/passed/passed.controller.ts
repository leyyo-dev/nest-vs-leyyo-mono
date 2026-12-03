import { Controller, Get, Req } from '@nestjs/common';
import type { ShopRequest } from '../shop/shop-user.ts';
import { PassedOrdersService } from './passed-orders.service.ts';

/** The plain way: the handler reads `request.user` and passes it down. */
@Controller('passed')
export class PassedController {
  constructor(private readonly orders: PassedOrdersService) {}

  /** The user, handed two levels down. */
  @Get('deep')
  deep(@Req() request: Required<ShopRequest>): string {
    return this.orders.mine(request.user);
  }
}
