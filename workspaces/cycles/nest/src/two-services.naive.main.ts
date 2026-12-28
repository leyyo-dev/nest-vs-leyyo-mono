// Case 1, as first written: two services in two files, each takes the other in its constructor.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './two-services/naive/app.module.ts';

await bootstrap(AppModule);
