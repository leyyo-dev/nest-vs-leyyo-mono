// Release 2 with `synchronize: true`.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { SynchronizedShopModule } from './bikes/synchronized-shop.module.ts';

await bootstrap(SynchronizedShopModule);
