// Mistake 2 with the checks written by hand, on a class that is in no module.
import './conflict-checked-plain/invoice-printer.ts';
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './baseline/app.module.ts';

await bootstrap(AppModule);
