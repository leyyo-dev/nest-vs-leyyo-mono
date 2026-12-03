// The sales desk: a second service, which calls the bike service at `BIKE_REMOTE_BASE_URL`.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './client/app.module.ts';

await bootstrap(AppModule);
