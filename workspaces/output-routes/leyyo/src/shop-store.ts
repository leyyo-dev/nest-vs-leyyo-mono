import { Injectable } from '@leyyo/core';
import { ShopData } from '@leyyo/nest-vs-leyyo-shared';

/** The web shop of Velo in memory, the same data as the store of the Nest application. */
@Injectable()
export class ShopStore extends ShopData {}
