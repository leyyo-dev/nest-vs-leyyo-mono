// Five mistakes at once: three wrong keys of the environment (given by the run), a service that is not registered and two decorators in conflict.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './many/naive/app.module.ts';

await bootstrap(AppModule);
