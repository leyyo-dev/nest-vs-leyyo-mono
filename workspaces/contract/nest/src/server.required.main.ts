// The stock service, "required".
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './server/required/app.module.ts';

await bootstrap(AppModule);
