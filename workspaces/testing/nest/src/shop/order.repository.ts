import { Injectable } from '@nestjs/common';
import type { Order } from './order.ts';

/** The orders of the shop; in memory here, a database in a real shop. */
@Injectable()
export class OrderRepository {
  private readonly orders = new Map<string, Order>([
    ['o-1', { id: 'o-1', customerEmail: 'defne@velo.example', bikeId: 'b-1', status: 'placed' }],
    ['o-2', { id: 'o-2', customerEmail: 'joris@velo.example', bikeId: 'b-2', status: 'placed' }],
  ]);

  /** The order, `undefined` when there is none. */
  find(id: string): Promise<Order | undefined> {
    return Promise.resolve(this.orders.get(id));
  }

  /** Keeps the order. */
  save(order: Order): Promise<void> {
    this.orders.set(order.id, order);
    return Promise.resolve();
  }
}
