// The inventory service, shared library "added".
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './server/added/app.module.ts';

await bootstrap(AppModule);
