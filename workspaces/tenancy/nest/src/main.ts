// The entry point of the hand-written row: two bike shops in one application, the tenant of a
// call in an AsyncLocalStorage, and every repository method passing it to its query.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { ShopModule } from './hand/shop.module.ts';

await bootstrap(ShopModule);
