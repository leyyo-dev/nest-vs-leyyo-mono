// The entry point of the Prisma row with an exception filter for Prisma's known request errors.
import { HttpAdapterHost } from '@nestjs/core';
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { PrismaClientExceptionFilter } from './prisma/prisma-client-exception.filter.ts';
import { ShopModule } from './prisma/shop.module.ts';

await bootstrap(ShopModule, (app) => {
  app.useGlobalFilters(new PrismaClientExceptionFilter(app.get(HttpAdapterHost).httpAdapter));
});
