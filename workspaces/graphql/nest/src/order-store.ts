import { Injectable } from '@nestjs/common';
import { OrderBook } from '@leyyo/nest-vs-leyyo-shared';

/** The orders and customers of the shop, with a counter of every read; the same as Leyyo's. */
@Injectable()
export class OrderStore extends OrderBook {}
