// Case 3, as first written: only the payments take the orders, but `orders.service.ts` imports a
// constant of `payments.service.ts`: the two files import each other.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './import-cycle/naive/app.module.ts';

await bootstrap(AppModule);
