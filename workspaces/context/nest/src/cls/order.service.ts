import { HttpService } from '@nestjs/axios';
import { HttpException, Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import type { ClientGrpc } from '@nestjs/microservices';
import { Outbox } from '@nestjs/outbox';
import { SchedulerRegistry } from '@nestjs/schedule';
import { isAxiosError } from 'axios';
import { firstValueFrom } from 'rxjs';
import { DataSource, type EntityManager } from 'typeorm';
import { ENV } from '../shop/env.ts';
import type { OrderRecord } from '../shop/order.model.ts';
import type { PlaceOrderDto } from '../shop/place-order.dto.ts';
import type { StockRpc } from '../shop/stock-rpc.ts';
import { ClsTrail } from './cls-trail.ts';
import { OutgoingContext } from './outgoing-context.ts';

/** The orders of the shop, one level below their handlers; it never sees a request. */
@Injectable()
export class OrderService implements OnModuleInit {
  private stockRpc: StockRpc;

  constructor(
    private readonly trail: ClsTrail,
    private readonly outgoing: OutgoingContext,
    private readonly http: HttpService,
    @Inject('STOCK_PACKAGE') private readonly client: ClientGrpc,
    private readonly dataSource: DataSource,
    private readonly outbox: Outbox<EntityManager>,
    private readonly schedulerRegistry: SchedulerRegistry,
  ) {}

  /** Takes the gRPC service from its client, as the gRPC chapter does. */
  onModuleInit(): void {
    this.stockRpc = this.client.getService<StockRpc>('StockService');
  }

  /**
   * Places an order: holds the bikes back over HTTP, asks the stock over gRPC, adds the packing
   * to the queue and plans the restock.
   */
  async place(input: PlaceOrderDto): Promise<OrderRecord> {
    this.trail.note('orders.service');
    await this.reserve(input);
    await firstValueFrom(this.stockRpc.readStock({ bikeId: input.sku }, this.outgoing.metadata()));
    await this.dataSource.transaction(async (manager) => {
      await this.outbox.add(manager, {
        topic: 'orders.pack-order',
        payload: { sku: input.sku },
        headers: this.outgoing.headers(),
      });
    });
    this.outbox.notify();
    const timeout = setTimeout(() => {
      this.trail.note('orders.scheduled');
    }, 50);
    this.schedulerRegistry.addTimeout(`restock-${String(Date.now())}-${input.sku}`, timeout);
    return { sku: input.sku, status: 'placed' };
  }

  /** Looks an order up, for the WebSocket message and the GraphQL query. */
  find(sku: string, hop: string): OrderRecord {
    this.trail.note(hop);
    return { sku, status: 'placed' };
  }

  /** The HTTP call to the stock service; its error answer becomes the answer of this service. */
  private async reserve(input: PlaceOrderDto): Promise<void> {
    try {
      await firstValueFrom(this.http.post(`${ENV.stockUrl}/stock/reservations`, input));
    } catch (error) {
      if (isAxiosError(error) && error.response) {
        throw new HttpException(error.response.data as object, error.response.status);
      }
      throw error;
    }
  }
}
