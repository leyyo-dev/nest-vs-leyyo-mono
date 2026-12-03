import { BaseError, Inject, Input, Output } from '@leyyo/core';
import { Get, Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { OutOfStockError } from '@leyyo/nest-vs-leyyo-sdk-leyyo-inventory-sdk';
import { InventoryRemote } from '../client/inventory.remote.ts';
import { AvailabilityDto, type Availability } from './availability.dto.ts';
import { FindingDto, type Finding } from './finding.dto.ts';
import { OrderResultDto, type OrderResult } from './order-result.dto.ts';
import { PlaceOrderDto } from './place-order.dto.ts';
import { SkuPathDto } from './sku-path.dto.ts';

/** The orders service of the bike shop: a service of its own that asks the inventory service. */
@Controller({ path: '/orders' })
@Public()
export class OrdersController {
  @Inject(InventoryRemote)
  private accessor _inventory!: InventoryRemote;

  /** Places an order; a sold-out article is an answer, every other error passes through. */
  @Post()
  @Input(PlaceOrderDto)
  @Output(OrderResultDto)
  async place(input: PlaceOrderDto): Promise<OrderResult> {
    try {
      const reservation = await this._inventory.reserve({
        sku: input.sku,
        quantity: input.quantity,
      });
      return { result: 'placed', reservationId: reservation.reservationId };
    } catch (e) {
      if (e instanceof OutOfStockError) {
        return { result: 'sold-out', sku: e.sku, available: e.available };
      }
      throw e;
    }
  }

  /** How many of an article are left; it catches nothing. */
  @Get('/availability/:sku')
  @Input(SkuPathDto)
  @Output(AvailabilityDto)
  async availability(input: SkuPathDto): Promise<Availability> {
    const stock = await this._inventory.one({ sku: input.sku });
    return { sku: stock.sku, available: stock.available };
  }

  /** Tries a reservation and answers what its `catch` held, for the scenarios. */
  @Post('/probe')
  @Input(PlaceOrderDto)
  @Output(FindingDto)
  async probe(input: PlaceOrderDto): Promise<Finding> {
    try {
      await this._inventory.reserve({ sku: input.sku, quantity: input.quantity });
      return { caught: 'nothing', isOutOfStock: false };
    } catch (e) {
      return this._describe(e);
    }
  }

  /** What can be read from a caught value. */
  private _describe(e: unknown): Finding {
    if (!(e instanceof BaseError)) {
      return { caught: e instanceof Error ? e.constructor.name : typeof e, isOutOfStock: false };
    }
    const { $status: status, sku, available } = e.params;
    return {
      caught: e.constructor.name,
      isOutOfStock: e instanceof OutOfStockError,
      name: e.toPublicJSON().name,
      message: e.message,
      ...(typeof status === 'number' ? { status } : {}),
      ...(typeof sku === 'string' ? { sku } : {}),
      ...(typeof available === 'number' ? { available } : {}),
    };
  }
}
