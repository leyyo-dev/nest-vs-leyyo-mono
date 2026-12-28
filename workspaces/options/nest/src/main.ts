// The entry point: the shop with the price list configured once at the root.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { ShopModule } from './prices.ts';

await bootstrap(ShopModule);
