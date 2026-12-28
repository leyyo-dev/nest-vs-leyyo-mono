// The sales desk: a second service, which calls the stock service at `STOCK_REMOTE_BASE_URL`.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './client/app.module.ts';

await bootstrap(AppModule);
