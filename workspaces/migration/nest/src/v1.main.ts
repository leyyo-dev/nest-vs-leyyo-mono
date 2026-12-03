// The entry point of release 1, the code before the schema change.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { ShopModule } from './v1/shop.module.ts';

await bootstrap(ShopModule);
