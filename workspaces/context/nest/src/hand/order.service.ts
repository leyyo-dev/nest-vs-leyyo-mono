import { Metadata } from '@grpc/grpc-js';
import { HttpService } from '@nestjs/axios';
import { HttpException, Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import type { ClientGrpc } from '@nestjs/microservices';
import { Outbox } from '@nestjs/outbox';
import { SchedulerRegistry } from '@nestjs/schedule';
import { isAxiosError } from 'axios';
import { firstValueFrom } from 'rxjs';
import { DataSource, type EntityManager } from 'typeorm';
import type { CallContext } from '../shop/call-context.ts';
import { ENV } from '../shop/env.ts';
import type { OrderRecord } from '../shop/order.model.ts';
import type { PlaceOrderDto } from '../shop/place-order.dto.ts';
import type { StockRpc } from '../shop/stock-rpc.ts';
import { TrailLog } from '../shop/trail-log.ts';
import { headersOf } from './context-of.ts';

/** The orders of the shop, one level below their handlers; the context is handed to it. */
@Injectable()
export class OrderService implements OnModuleInit {
  private stockRpc: StockRpc;

  constructor(
    private readonly trail: TrailLog,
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
   * to the queue and plans the restock; the id goes into each of them by hand.
   */
  async place(input: PlaceOrderDto, context: CallContext): Promise<OrderRecord> {
    this.trail.add('orders.service', context);
    await this.reserve(input, context);
    const metadata = new Metadata();
    for (const [name, value] of Object.entries(headersOf(context))) {
      metadata.set(name, value);
    }
    await firstValueFrom(this.stockRpc.readStock({ bikeId: input.sku }, metadata));
    await this.dataSource.transaction(async (manager) => {
      await this.outbox.add(manager, {
        topic: 'orders.pack-order',
        payload: { sku: input.sku },
        headers: headersOf(context),
      });
    });
    this.outbox.notify();
    const timeout = setTimeout(() => {
      this.trail.add('orders.scheduled', context);
    }, 50);
    this.schedulerRegistry.addTimeout(`restock-${String(Date.now())}-${input.sku}`, timeout);
    return { sku: input.sku, status: 'placed' };
  }

  /** Looks an order up, for the WebSocket message and the GraphQL query. */
  find(sku: string, hop: string, context: CallContext): OrderRecord {
    this.trail.add(hop, context);
    return { sku, status: 'placed' };
  }

  /** The HTTP call to the stock service; its error answer becomes the answer of this service. */
  private async reserve(input: PlaceOrderDto, context: CallContext): Promise<void> {
    try {
      await firstValueFrom(
        this.http.post(`${ENV.stockUrl}/stock/reservations`, input, {
          headers: headersOf(context),
        }),
      );
    } catch (error) {
      if (isAxiosError(error) && error.response) {
        throw new HttpException(error.response.data as object, error.response.status);
      }
      throw error;
    }
  }
}
