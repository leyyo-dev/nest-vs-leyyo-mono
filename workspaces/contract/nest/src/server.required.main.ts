// The stock service, "required".
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './server/required/app.module.ts';

await bootstrap(AppModule);
