// The entry point: the shop on the stock package of another team.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { ShopModule } from './stock.controller.ts';

await bootstrap(ShopModule);
