import { Injectable } from '@leyyo/core';
import { OrderBook } from '@leyyo/vs-nest-shared';

/** The orders and customers of the shop, with a counter of every read; the same as Nest's. */
@Injectable()
export class OrderStore extends OrderBook {}
