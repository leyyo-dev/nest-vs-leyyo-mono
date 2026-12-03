import type { ClsStore } from 'nestjs-cls';

/** What the CLS store of a call holds besides its id. */
export interface ShopStore extends ClsStore {
  caller?: string;
  language?: string;
}
