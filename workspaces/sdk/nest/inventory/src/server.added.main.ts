// The inventory service, shared library "added".
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './server/added/app.module.ts';

await bootstrap(AppModule);
