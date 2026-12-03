// The inventory service, shared library "v1".
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './server/v1/app.module.ts';

await bootstrap(AppModule);
