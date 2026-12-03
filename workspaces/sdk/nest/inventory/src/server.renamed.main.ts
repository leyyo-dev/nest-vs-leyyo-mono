// The inventory service, shared library "renamed".
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './server/renamed/app.module.ts';

await bootstrap(AppModule);
