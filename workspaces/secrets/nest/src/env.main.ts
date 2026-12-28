// Secrets of the environment: `STORE_DB_PASSWORD` and `STORE_API_KEY` read through `@nestjs/config`.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './env/app.module.ts';

await bootstrap(AppModule);
