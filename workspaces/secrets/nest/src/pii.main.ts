// Personal data: a customer record with an email, a phone and a tax number; the default logger and exception filter.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './pii/app.module.ts';

await bootstrap(AppModule);
