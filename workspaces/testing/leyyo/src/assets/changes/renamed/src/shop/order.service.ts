import { Inject, Injectable, logger, NotFoundError } from '@leyyo/core';
import { Clock } from './clock.ts';
import { MailSender } from './mail-sender.ts';
import { OrderRepository } from './order.repository.ts';
import type { Order } from './order.ts';

/** Confirms orders: three dependencies, a repository, a mail sender and a clock. */
@Injectable()
export class OrderService {
  @Inject(OrderRepository)
  private accessor _orders!: OrderRepository;
  @Inject(MailSender)
  private accessor _mail!: MailSender;
  @Inject(Clock)
  private accessor _clock!: Clock;

  /** Confirms an order and tells its customer; a mail that fails never undoes the confirmation. */
  async confirm(id: string, note: string): Promise<Order> {
    const order = await this._orders.find(id);
    if (order === undefined) {
      throw new NotFoundError({ entity: 'order', id });
    }
    const confirmed: Order = {
      ...order,
      status: 'confirmed',
      confirmedAt: this._clock.now().toISOString(),
      note,
    };
    await this._orders.save(confirmed);
    try {
      await this._mail.sendMail(order.customerEmail, `Order ${id} is confirmed`);
    } catch (e) {
      logger.named('velo.shop.orders').warn('the confirmation mail was not sent', { id, e });
    }
    return confirmed;
  }
}
