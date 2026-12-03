import { Body, ConflictException, Controller, Param, Patch } from '@nestjs/common';
import { I18n, type I18nContext } from 'nestjs-i18n';
import { OrderChangeDto } from './order-change.dto.ts';

/** The orders of the shop; order `o-7` is being packed. */
@Controller('orders')
export class OrdersController {
  /** Changes the quantity of an order that is not locked. */
  @Patch(':orderId')
  change(
    @Param('orderId') orderId: string,
    @Body() body: OrderChangeDto,
    @I18n() i18n: I18nContext,
  ): { orderId: string; quantity: number } {
    if (orderId === 'o-7') {
      throw new ConflictException(i18n.t('errors.ORDER_LOCKED', { args: { orderId } }));
    }
    return { orderId, quantity: body.quantity };
  }
}
