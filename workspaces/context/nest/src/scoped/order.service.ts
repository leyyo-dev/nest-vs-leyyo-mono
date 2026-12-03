import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { firstValueFrom } from 'rxjs';
import { constructed } from '../shop/constructions.ts';
import { ENV } from '../shop/env.ts';
import type { OrderRecord } from '../shop/order.model.ts';
import type { PlaceOrderDto } from '../shop/place-order.dto.ts';
import { headersOf } from '../hand/context-of.ts';
import { RequestContext } from './request-context.ts';
import { ScopedTrail } from './scoped-trail.ts';

/** The orders of the shop, one level below their handler; it never sees the request. */
@Injectable()
export class OrderService {
  constructor(
    private readonly trail: ScopedTrail,
    private readonly context: RequestContext,
    private readonly http: HttpService,
  ) {
    constructed('OrderService');
  }

  /** Places an order: holds the bikes back over HTTP, the context in the headers of the call. */
  async place(input: PlaceOrderDto): Promise<OrderRecord> {
    this.trail.note('orders.service');
    await firstValueFrom(
      this.http.post(`${ENV.stockUrl}/stock/reservations`, input, {
        headers: headersOf(this.context),
      }),
    );
    return { sku: input.sku, status: 'placed' };
  }
}
