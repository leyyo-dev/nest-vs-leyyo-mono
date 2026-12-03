// The entry point of the TypeORM row with an exception filter for `QueryFailedError`.
import { HttpAdapterHost } from '@nestjs/core';
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { QueryFailedFilter } from './typeorm/query-failed.filter.ts';
import { ShopModule } from './typeorm/shop.module.ts';

await bootstrap(ShopModule, (app) => {
  app.useGlobalFilters(new QueryFailedFilter(app.get(HttpAdapterHost).httpAdapter));
});
