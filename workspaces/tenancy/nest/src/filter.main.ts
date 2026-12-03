// The entry point of the community row: the same shops, with the tenant condition in a filter of
// MikroORM on the entity instead of in every repository method.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { ShopModule } from './filter/shop.module.ts';

await bootstrap(ShopModule);
