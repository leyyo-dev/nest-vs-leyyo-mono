// The stock service, "new-error".
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './server/new-error/app.module.ts';

await bootstrap(AppModule);
