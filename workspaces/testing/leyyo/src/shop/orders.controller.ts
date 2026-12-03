import { Inject, Input, Output } from '@leyyo/core';
import { Post } from '@leyyo/common-http';
import { Authenticate, HasRole, LoadPermissions } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { ConfirmOrderDto, OrderDto } from './order.dto.ts';
import { OrderService } from './order.service.ts';

/** An order as the handler answers it; `OrderDto` declares the same fields for the output. */
interface OrderView {
  readonly id: string;
  readonly status: string;
  readonly confirmedAt?: string | undefined;
  readonly note?: string | undefined;
}

/** The orders over HTTP, for a signed-in caller. */
@Controller({ path: '/orders' })
@Authenticate()
@LoadPermissions()
export class OrdersController {
  @Inject(OrderService)
  private accessor _service!: OrderService;

  /** Confirms an order; only a manager may. */
  @Post('/:id/confirm')
  @HasRole('manager')
  @Input(ConfirmOrderDto)
  @Output(OrderDto)
  async confirm(input: ConfirmOrderDto): Promise<OrderView> {
    const { id, status, confirmedAt, note } = await this._service.confirm(input.id, input.note);
    return { id, status, confirmedAt, note };
  }
}
