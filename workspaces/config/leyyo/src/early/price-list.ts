import { config } from '@leyyo/core';
import { ShopConfig } from '../shop/shop.config.ts';

/** Reads the page size while the module loads, before `lifecycle.start()` loads the config. */
const PAGE_SIZE = config.get(ShopConfig).pageSize;

console.log(`read at import: ${typeof PAGE_SIZE}:${JSON.stringify(PAGE_SIZE)}`);
