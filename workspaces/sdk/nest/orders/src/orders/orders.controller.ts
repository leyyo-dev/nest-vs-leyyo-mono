import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { isAxiosError } from 'axios';
import {
  InventoryClient,
  OutOfStockException,
  type OutOfStockBody,
} from '@leyyo/nest-vs-leyyo-sdk-nest-inventory-sdk';
import type { Availability, Finding, OrderResult } from './orders.interface.ts';
import { PlaceOrderDto } from './place-order.dto.ts';

/** The orders service of the bike shop: a service of its own that asks the inventory service. */
@Controller('orders')
export class OrdersController {
  constructor(private readonly inventory: InventoryClient) {}

  /** Places an order; a sold-out article is an answer, every other error passes through. */
  @Post()
  async place(@Body() body: PlaceOrderDto): Promise<OrderResult> {
    try {
      const reservation = await this.inventory.reserve({ sku: body.sku, quantity: body.quantity });
      return { result: 'placed', reservationId: reservation.reservationId };
    } catch (e) {
      if (isAxiosError<OutOfStockBody>(e) && e.response?.status === 409) {
        return {
          result: 'sold-out',
          sku: e.response.data.sku,
          available: e.response.data.available,
        };
      }
      throw e;
    }
  }

  /** How many of an article are left; it catches nothing. */
  @Get('availability/:sku')
  async availability(@Param('sku') sku: string): Promise<Availability> {
    const stock = await this.inventory.one(sku);
    return { sku: stock.sku, available: stock.available };
  }

  /** Tries a reservation and answers what its `catch` held, for the scenarios. */
  @Post('probe')
  async probe(@Body() body: PlaceOrderDto): Promise<Finding> {
    try {
      await this.inventory.reserve({ sku: body.sku, quantity: body.quantity });
      return { caught: 'nothing', isOutOfStock: false };
    } catch (e) {
      return this.describe(e);
    }
  }

  /** What can be read from a caught value. */
  private describe(e: unknown): Finding {
    const caught = e instanceof Error ? e.constructor.name : typeof e;
    const isOutOfStock = e instanceof OutOfStockException;
    if (!isAxiosError<Partial<OutOfStockBody>>(e)) {
      return { caught, isOutOfStock };
    }
    const body = e.response?.data;
    return {
      caught,
      isOutOfStock,
      ...(e.code === undefined ? {} : { name: e.code }),
      message: e.message,
      ...(e.response === undefined ? {} : { status: e.response.status }),
      ...(typeof body?.sku === 'string' ? { sku: body.sku } : {}),
      ...(typeof body?.available === 'number' ? { available: body.available } : {}),
    };
  }
}
