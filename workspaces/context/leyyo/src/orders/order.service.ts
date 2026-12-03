import { asl, Inject, Injectable } from '@leyyo/core';
import { scheduler } from '@leyyo/scheduler';
import { Trail } from '../shop/trail.ts';
import { ClientsSetup } from './clients-setup.service.ts';
import type { Order } from './order.dto.ts';
import { PackOrderDispatcher } from './pack-order.dispatcher.ts';
import type { PlaceOrderDto } from './place-order.dto.ts';
import { RestockScheduler } from './restock.scheduler.ts';
import { StockRemote } from './stock.remote.ts';

/** The orders of the shop, one level below their handlers; it never sees a request. */
@Injectable()
export class OrderService {
  @Inject(Trail)
  private accessor _trail!: Trail;
  @Inject(StockRemote)
  private accessor _stock!: StockRemote;
  @Inject(ClientsSetup)
  private accessor _clients!: ClientsSetup;
  @Inject(PackOrderDispatcher)
  private accessor _packing!: PackOrderDispatcher;

  /**
   * Places an order: holds the bikes back over HTTP, asks the stock over gRPC, adds the packing
   * to the queue and triggers the restock job three ways: as code does, as code does with the id
   * of the call, and as the `trigger-job` command does.
   */
  async place(input: PlaceOrderDto): Promise<Order> {
    this._trail.note('orders.service');
    await this._stock.reserve({ sku: input.sku, quantity: input.quantity });
    await this._clients.stock.readStock({ bikeId: input.sku });
    await this._packing.pack({ sku: input.sku });
    const run = scheduler.trigger(RestockScheduler, { payload: { hop: 'orders.scheduled' } });
    await run.finished;
    const withId = scheduler.trigger(RestockScheduler, {
      payload: { hop: 'orders.scheduled-with-id' },
      ...(asl.correlationId === undefined ? {} : { correlationId: asl.correlationId }),
    });
    await withId.finished;
    await scheduler.commands.trigger('RestockScheduler', {
      payload: { hop: 'orders.scheduled-command' },
    });
    return { sku: input.sku, status: 'placed' };
  }

  /** Looks an order up, for the WebSocket message and the GraphQL query. */
  find(sku: string, hop: string): Order {
    this._trail.note(hop);
    return { sku, status: 'placed' };
  }
}
