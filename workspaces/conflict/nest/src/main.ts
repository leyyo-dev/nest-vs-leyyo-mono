// The entry point of the default row: TypeORM as the NestJS documentation sets it up, and no code
// for a taken value.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { ShopModule } from './typeorm/shop.module.ts';

await bootstrap(ShopModule);
