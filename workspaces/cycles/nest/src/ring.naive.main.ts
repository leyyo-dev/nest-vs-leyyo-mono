// Case 2, as first written: orders, payments and inventory in a ring, each takes the next in its
// constructor.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './ring/naive/app.module.ts';

await bootstrap(AppModule);
