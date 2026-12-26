// The entry point: the shop gives the price list a function through `forRoot({ round })`.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { RoundingShopModule } from './rounding.ts';

await bootstrap(RoundingShopModule);
