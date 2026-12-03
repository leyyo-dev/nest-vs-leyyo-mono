// The entry point of the Prisma row: the bikes through Prisma, the probe of `@nestjs/terminus`
// with its `PrismaHealthIndicator`.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { ShopModule } from './prisma/shop.module.ts';

await bootstrap(ShopModule);
