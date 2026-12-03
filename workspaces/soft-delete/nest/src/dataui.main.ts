// The entry point of the community row: the routes of `@dataui/crud` over `@dataui/crud-typeorm`,
// with `query.softDelete`.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './dataui/app.module.ts';

await bootstrap(AppModule);
