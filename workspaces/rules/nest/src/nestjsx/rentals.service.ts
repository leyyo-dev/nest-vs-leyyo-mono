import { Injectable } from '@nestjs/common';
import { MemoryCrudService } from './memory-crud.service.ts';
import { ShopStore } from '../shop/shop-store.ts';

/** The rentals of the shop for `@Crud`. */
@Injectable()
export class RentalsService extends MemoryCrudService {
  constructor(store: ShopStore) {
    super(store, 'rental');
  }
}
