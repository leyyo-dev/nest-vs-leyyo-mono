// Release 2 that applies its pending migrations when it starts.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { MigratingShopModule } from './bikes/migrating-shop.module.ts';

await bootstrap(MigratingShopModule);
