// The entry point of the Prisma row: the client as a provider, and no code for a taken value.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { ShopModule } from './prisma/shop.module.ts';

await bootstrap(ShopModule);
