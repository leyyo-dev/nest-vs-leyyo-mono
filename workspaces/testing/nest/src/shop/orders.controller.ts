import { Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from './auth.guard.ts';
import { ConfirmOrderDto } from './confirm-order.dto.ts';
import { OrderService } from './order.service.ts';
import { Roles } from './roles.decorator.ts';
import { RolesGuard } from './roles.guard.ts';

/** An order as the shop answers it. */
interface OrderView {
  readonly id: string;
  readonly status: string;
  readonly confirmedAt?: string | undefined;
  readonly note?: string | undefined;
}

/** The orders over HTTP, for a signed-in caller. */
@Controller('orders')
@UseGuards(AuthGuard, RolesGuard)
export class OrdersController {
  constructor(private readonly service: OrderService) {}

  /** Confirms an order; only a manager may. */
  @Post(':id/confirm')
  @Roles('manager')
  async confirm(@Param('id') orderId: string, @Body() body: ConfirmOrderDto): Promise<OrderView> {
    const { id, status, confirmedAt, note } = await this.service.confirm(orderId, body.note);
    return { id, status, confirmedAt, note };
  }
}
