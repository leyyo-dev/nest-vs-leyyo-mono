// The entry point as the documentation sets the shop up: NestJS has no metrics of its own, so no
// route serves any.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { connectKafka } from './shop/kafka.ts';
import { ShopModule } from './shop/shop.module.ts';

await bootstrap(ShopModule, connectKafka);
