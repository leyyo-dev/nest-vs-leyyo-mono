// Release 2 with `synchronize: true` and a default for each new column.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { DefaultsShopModule } from './sync/shop.module.ts';

await bootstrap(DefaultsShopModule);
