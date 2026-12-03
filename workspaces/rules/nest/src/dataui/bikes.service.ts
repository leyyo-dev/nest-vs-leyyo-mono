import { Injectable } from '@nestjs/common';
import { MemoryCrudService } from './memory-crud.service.ts';
import { ShopStore } from '../shop/shop-store.ts';

/** The bikes of the shop for `@Crud`. */
@Injectable()
export class BikesService extends MemoryCrudService {
  constructor(store: ShopStore) {
    super(store, 'bike');
  }
}
