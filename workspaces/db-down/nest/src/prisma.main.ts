// The entry point of the Prisma row: the bikes through Prisma, the probe of `@nestjs/terminus`
// with its `PrismaHealthIndicator`.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { ShopModule } from './prisma/shop.module.ts';

await bootstrap(ShopModule);
