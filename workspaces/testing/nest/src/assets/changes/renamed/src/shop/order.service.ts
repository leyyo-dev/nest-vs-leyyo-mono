import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Clock } from './clock.ts';
import { MailSender } from './mail-sender.ts';
import { OrderRepository } from './order.repository.ts';
import type { Order } from './order.ts';

/** Confirms orders: three dependencies, a repository, a mail sender and a clock. */
@Injectable()
export class OrderService {
  private readonly logger = new Logger(OrderService.name);

  constructor(
    private readonly orders: OrderRepository,
    private readonly mail: MailSender,
    private readonly clock: Clock,
  ) {}

  /** Confirms an order and tells its customer; a mail that fails never undoes the confirmation. */
  async confirm(id: string, note: string): Promise<Order> {
    const order = await this.orders.find(id);
    if (order === undefined) {
      throw new NotFoundException(`Order ${id} not found`);
    }
    const confirmed: Order = {
      ...order,
      status: 'confirmed',
      confirmedAt: this.clock.now().toISOString(),
      note,
    };
    await this.orders.save(confirmed);
    try {
      await this.mail.sendMail(order.customerEmail, `Order ${id} is confirmed`);
    } catch (e) {
      this.logger.warn(`the confirmation mail of ${id} was not sent: ${String(e)}`);
    }
    return confirmed;
  }
}
