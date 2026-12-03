// Case 3, the same files loaded in the other order: something imports the payments first.
import './import-cycle/naive/payments.service.ts';
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './import-cycle/naive/app.module.ts';

await bootstrap(AppModule);
