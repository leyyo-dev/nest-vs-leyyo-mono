// The entry point of the row where readiness is not wired: the shop without the health module.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { ShopModule } from './shop.module.ts';

await bootstrap(ShopModule);
