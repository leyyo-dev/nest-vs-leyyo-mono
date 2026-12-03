// The stock service, "moved".
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './server/moved/app.module.ts';

await bootstrap(AppModule);
