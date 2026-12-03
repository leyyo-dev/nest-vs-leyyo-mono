import { Injectable } from '@nestjs/common';
import { MemoryCrudService } from './memory-crud.service.ts';
import { ShopStore } from '../shop/shop-store.ts';

/** The customers of the shop for `@Crud`. */
@Injectable()
export class CustomersService extends MemoryCrudService {
  constructor(store: ShopStore) {
    super(store, 'customer');
  }
}
