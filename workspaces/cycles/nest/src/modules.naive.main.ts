// Case 4, as first written: the orders module imports the payments module and the other way
// round; the services themselves form no cycle.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './modules/naive/app.module.ts';

await bootstrap(AppModule);
