import type { ClsStore } from 'nestjs-cls';
import type { ShopUser } from '../shop/shop-user.ts';

/** What the CLS store of a call holds. */
export interface ShopStore extends ClsStore {
  user?: ShopUser;
}
