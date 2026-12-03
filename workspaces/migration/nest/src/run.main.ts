// Release 2 that applies its pending migrations when it starts.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { MigratingShopModule } from './bikes/migrating-shop.module.ts';

await bootstrap(MigratingShopModule);
