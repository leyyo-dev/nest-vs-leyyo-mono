// The customer list on the community package `nestjs-paginate`: `GET /customers`.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './paginate/app.module.ts';
import { setupDocs } from './shop/docs.ts';

await bootstrap(AppModule, setupDocs);
