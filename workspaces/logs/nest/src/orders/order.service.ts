import { HttpService } from '@nestjs/axios';
import {
  Inject,
  Injectable,
  Logger,
  UnprocessableEntityException,
  type OnModuleInit,
} from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import { isAxiosError } from 'axios';
import { firstValueFrom } from 'rxjs';
import { ORDER_PLACED } from '../shop/topics.ts';
import type { CheckoutDto, Placed } from './checkout.dto.ts';
import { CheckoutFailedError } from './checkout-failed.error.ts';
import { fieldLog } from '../shop/field-log.ts';

/** The orders of the shop: a checkout reserves the bikes in the stock service and tells the shop. */
@Injectable()
export class OrderService implements OnModuleInit {
  private readonly logger = new Logger(OrderService.name);

  constructor(
    private readonly http: HttpService,
    @Inject('SHOP_EVENTS') private readonly client: ClientKafka,
  ) {}

  /** Connects the producer, as the documentation does. */
  async onModuleInit(): Promise<void> {
    await this.client.connect();
  }

  /**
   * Reserves the bikes, then publishes the placed order. The id of the call is passed on by hand:
   * as a header of the request to the stock service and as a header of the message.
   */
  async place(orderId: string, order: CheckoutDto, correlationId: string): Promise<Placed> {
    const placed = { orderId, sku: order.sku, quantity: order.quantity, email: order.email };
    fieldLog.write(this.logger, 'reserving stock', { correlationId, order: placed });
    const reservationId = await this.reserve(orderId, order, correlationId);
    this.client.emit(ORDER_PLACED, {
      key: orderId,
      value: placed,
      headers: { 'correlation-id': correlationId },
    });
    return { orderId, reservationId };
  }

  /** Too few bikes left is the answer of the stock service; every other failure is wrapped. */
  private async reserve(
    orderId: string,
    order: CheckoutDto,
    correlationId: string,
  ): Promise<string> {
    try {
      const response = await firstValueFrom(
        this.http.post<{ reservationId: string }>('/stock/reservations', order, {
          headers: { 'Correlation-Id': correlationId },
        }),
      );
      return response.data.reservationId;
    } catch (error) {
      if (isAxiosError<Record<string, unknown>>(error) && error.response?.status === 422) {
        throw new UnprocessableEntityException(error.response.data);
      }
      throw new CheckoutFailedError({ orderId, customer: order }, { cause: error });
    }
  }
}
