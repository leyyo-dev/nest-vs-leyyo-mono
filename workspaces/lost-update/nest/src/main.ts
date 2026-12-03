// The entry point: every row of the NestJS side in one application, each under its own path, on
// TypeORM as the NestJS documentation sets it up.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { ShopModule } from './shop.module.ts';

await bootstrap(ShopModule);
