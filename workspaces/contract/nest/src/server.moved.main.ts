// The stock service, "moved".
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './server/moved/app.module.ts';

await bootstrap(AppModule);
