// The entry point of release 2: the schema is left to the migrations of the TypeORM CLI.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { ShopModule } from './bikes/shop.module.ts';

await bootstrap(ShopModule);
